-- Testes de banco: isolamento multiempresa, papéis, livro-razão. Roda em psql com ON_ERROR_STOP.
create schema t;
grant usage on schema t to authenticated, anon;

create function t.login(uid uuid, mail text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', uid::text, false);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'email', mail)::text, false);
  execute 'set role authenticated';
end $$;
create function t.logout() returns void language plpgsql as $$
begin execute 'reset role'; perform set_config('request.jwt.claim.sub', '', false); perform set_config('request.jwt.claims', '', false); end $$;
grant execute on function t.login(uuid, text), t.logout() to authenticated, anon;

create function t.throws(q text, pat text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if sqlerrm ilike '%' || pat || '%' then return; end if;
    raise exception 'FAIL: [%] erro inesperado: %', q, sqlerrm;
  end;
  raise exception 'FAIL: [%] deveria falhar com "%"', q, pat;
end $$;
create function t.eq(label text, got anyelement, want anyelement) returns void language plpgsql as $$
begin
  if got is distinct from want then raise exception 'FAIL: % → obtido %, esperado %', label, got, want; end if;
  raise notice 'ok  %', label;
end $$;
create function t.rows(q text) returns int language plpgsql as $$
declare n int; begin execute q; get diagnostics n = row_count; return n; end $$;
grant execute on function t.throws(text, text), t.eq(text, anyelement, anyelement), t.rows(text) to authenticated, anon;

-- usuários
insert into auth.users (id, email, raw_user_meta_data) values
 ('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com', '{"full_name":"Dono A"}'),
 ('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com', '{"full_name":"Admin A"}'),
 ('a0000000-0000-0000-0000-000000000003', 'op.a@x.com',    '{"full_name":"Operador A"}'),
 ('b0000000-0000-0000-0000-000000000001', 'owner.b@x.com', '{"full_name":"Dono B"}');

select t.eq('trigger de signup cria profile', (select count(*)::int from profiles), 4);

-- ---------------------------------------------------------------- empresas e convites
select t.login('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com');
select id as org_a from create_organization('Pizzaria A', 'pizzaria', '11999990000', 'São Paulo', 'sp') \gset
select t.eq('segmento pré-carrega categorias', (select count(*)::int from categories), 4);
select t.eq('trial de 14 dias', (select status::text from subscriptions where organization_id = :'org_a'), 'trialing');
select token as tk_admin from create_invitation(:'org_a', 'Admin.A@x.com', 'admin') \gset
select token as tk_op from create_invitation(:'org_a', 'op.a@x.com', 'operator') \gset
select t.throws($$select * from create_invitation('$$ || :'org_a' || $$', 'x@x.com', 'owner')$$, 'cannot_invite_owner');
select t.logout();

select t.login('b0000000-0000-0000-0000-000000000001', 'owner.b@x.com');
select id as org_b from create_organization('Adega B', 'adega') \gset
select t.throws($$select accept_invitation('$$ || :'tk_admin' || $$')$$, 'invitation_email_mismatch');
select t.logout();

select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
select accept_invitation(:'tk_admin');
select t.throws($$select accept_invitation('$$ || :'tk_admin' || $$')$$, 'invitation_invalid');
select t.logout();
select t.login('a0000000-0000-0000-0000-000000000003', 'op.a@x.com');
select accept_invitation(:'tk_op');
select t.logout();

-- ---------------------------------------------------------------- produtos
select t.login('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com');
insert into products (organization_id, name, unit, cost_price, sale_price, min_stock, current_stock)
  values (:'org_a', 'Mussarela', 'kg', 10.00, 20.00, 5, 999) returning id as p1 \gset
select t.eq('saldo digitado é ignorado (nasce 0)', (select current_stock from products where id = :'p1'), 0::numeric);
select t.throws($$update products set current_stock = 50 where id = '$$ || :'p1' || $$'$$, 'stock_is_read_only');
select t.throws($$insert into products (organization_id, name) values ('$$ || :'org_b' || $$', 'Invasor')$$, 'row-level security');
select t.logout();

-- ---------------------------------------------------------------- isolamento A × B
select t.login('b0000000-0000-0000-0000-000000000001', 'owner.b@x.com');
select t.eq('B não vê organizations de A', (select count(*)::int from organizations), 1);
select t.eq('B não vê produtos de A', (select count(*)::int from products), 0);
select t.eq('B não vê produtos de A (view)', (select count(*)::int from v_products_public), 0);
select t.eq('B não vê memberships de A', (select count(*)::int from memberships where organization_id = :'org_a'), 0);
select t.eq('B não vê categorias de A', (select count(*)::int from categories where organization_id = :'org_a'), 0);
select t.throws($$select register_movement('$$ || :'p1' || $$', 'purchase', 5)$$, 'forbidden');
select t.throws($$select dashboard_kpis('$$ || :'org_a' || $$')$$, 'forbidden');
select t.throws($$select set_current_organization('$$ || :'org_a' || $$')$$, 'forbidden');
select t.throws($$select * from create_invitation('$$ || :'org_a' || $$', 'z@x.com', 'operator')$$, 'forbidden');
select t.eq('B não altera empresa de A', t.rows($$update organizations set name = 'hack' where id = '$$ || :'org_a' || $$'$$), 0);
select t.logout();

-- ---------------------------------------------------------------- movimentações (owner)
select t.login('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com');
select balance_after as b1 from register_movement(:'p1', 'purchase', 10, 8.50, null, 'nota 1', null, 'c0000000-0000-0000-0000-000000000001') \gset
select t.eq('entrada soma ao saldo', :b1::numeric, 10::numeric);
select t.eq('entrada grava custo do momento', (select unit_cost from stock_movements where idempotency_key = 'c0000000-0000-0000-0000-000000000001'), 8.50::numeric);
-- idempotência: repetir a mesma chave não duplica
select register_movement(:'p1', 'purchase', 10, 8.50, null, 'nota 1', null, 'c0000000-0000-0000-0000-000000000001');
select t.eq('idempotência: saldo segue 10', (select current_stock from products where id = :'p1'), 10::numeric);
select t.eq('idempotência: 1 linha', (select count(*)::int from stock_movements), 1);
select balance_after as b2 from register_movement(:'p1', 'sale', 3) \gset
select t.eq('saída subtrai', :b2::numeric, 7::numeric);
select t.eq('saída grava preço e custo', (select unit_price || '/' || unit_cost from stock_movements where type = 'sale'), '20.00/10.00');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'sale', 100)$$, 'insufficient_stock');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'loss', 1)$$, 'reason_required');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'sale', 0)$$, 'invalid_quantity');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'sale', 1, null, null, null, now() - interval '9 days')$$, 'date_too_old');
select register_movement(:'p1', 'loss', 1, null, 'vencido');
select balance_after as b3 from register_movement(:'p1', 'adjustment', 4) \gset
select t.eq('ajuste grava a diferença (contado 4 de 6)', :b3::numeric, 4::numeric);
select t.eq('ajuste direção negativa', (select direction::int from stock_movements where type = 'adjustment'), -1);
select t.throws($$select register_movement('$$ || :'p1' || $$', 'adjustment', 4)$$, 'no_difference');

-- imutabilidade
select t.throws($$update stock_movements set quantity = 99$$, 'permission denied');
select t.throws($$delete from stock_movements$$, 'permission denied');
select t.throws($$insert into stock_movements (organization_id, product_id, type, quantity, direction, balance_after, created_by)
                   values ('$$ || :'org_a' || $$', '$$ || :'p1' || $$', 'purchase', 1, 1, 1, auth.uid())$$, 'permission denied');
select t.logout();
-- mesmo superusuário/dono é barrado pelo gatilho
select t.throws($$update stock_movements set quantity = 99$$, 'movements_are_immutable');
select t.throws($$delete from stock_movements$$, 'movements_are_immutable');
select t.throws($$truncate stock_movements$$, 'movements_are_immutable');

-- estorno
select t.login('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com');
select id as m_sale from stock_movements where type = 'sale' \gset
select balance_after as b4 from reverse_movement(:'m_sale', 'lançado errado') \gset
select t.eq('estorno devolve a saída (4 + 3)', :b4::numeric, 7::numeric);
select t.throws($$select reverse_movement('$$ || :'m_sale' || $$', 'de novo')$$, 'already_reversed');
select t.eq('original marcado como estornado', (select is_reversed from v_movements where id = :'m_sale'), true);
select t.eq('invariante: saldo = soma das movimentações',
  (select current_stock from products where id = :'p1'),
  (select sum(direction * quantity) from stock_movements where product_id = :'p1'));
select t.eq('balance_after bate com o saldo', (select balance_after from stock_movements order by created_at desc, id limit 1), 7::numeric);

-- lote
select count(*)::int as nb from register_batch_movements(
  jsonb_build_array(jsonb_build_object('product_id', :'p1', 'type', 'purchase', 'quantity', 2),
                    jsonb_build_object('product_id', :'p1', 'type', 'purchase', 'quantity', 3)),
  'd0000000-0000-0000-0000-000000000001') \gset
select t.eq('lote grava 2 itens', :nb, 2);
select count(*)::int as nb2 from register_batch_movements(
  jsonb_build_array(jsonb_build_object('product_id', :'p1', 'type', 'purchase', 'quantity', 2),
                    jsonb_build_object('product_id', :'p1', 'type', 'purchase', 'quantity', 3)),
  'd0000000-0000-0000-0000-000000000001') \gset
select t.eq('lote é idempotente', (select current_stock from products where id = :'p1'), 12::numeric);
-- lote atômico: item inválido desfaz tudo
select t.throws($$select * from register_batch_movements(jsonb_build_array(
   jsonb_build_object('product_id', '$$ || :'p1' || $$', 'type', 'purchase', 'quantity', 5),
   jsonb_build_object('product_id', '$$ || :'p1' || $$', 'type', 'sale', 'quantity', 500)))$$, 'insufficient_stock');
select t.eq('lote atômico: saldo intacto', (select current_stock from products where id = :'p1'), 12::numeric);
select t.logout();

-- ---------------------------------------------------------------- operador: sem custo, sem ajuste, sem estorno
select t.login('a0000000-0000-0000-0000-000000000003', 'op.a@x.com');
select t.eq('operador não lê products (custo)', (select count(*)::int from products), 0);
select t.eq('operador lê v_products_public', (select count(*)::int from v_products_public), 1);
select t.eq('v_products_public não tem cost_price', (select count(*)::int from information_schema.columns where table_name = 'v_products_public' and column_name = 'cost_price'), 0);
select t.eq('v_stock_overview oculta custo', (select cost_price from v_stock_overview limit 1), null::numeric);
select t.eq('v_stock_overview oculta valor em estoque', (select stock_value from v_stock_overview limit 1), null::numeric);
select t.eq('operador não lê stock_movements', (select count(*)::int from stock_movements), 0);
select t.eq('v_movements oculta unit_cost', (select count(unit_cost)::int from v_movements), 0);
select t.eq('v_movements mostra valor só de venda', (select count(total_value)::int from v_movements where type not in ('sale','reversal')), 0);
select t.eq('dashboard sem valor em estoque', (dashboard_kpis(:'org_a') -> 'stock_value') = 'null'::jsonb, true);
select t.throws($$select register_movement('$$ || :'p1' || $$', 'adjustment', 1)$$, 'forbidden');
select t.throws($$insert into products (organization_id, name) values ('$$ || :'org_a' || $$', 'X')$$, 'row-level security');
select t.throws($$select reverse_movement((select id from v_movements where type = 'purchase' limit 1), 'tentando')$$, 'forbidden');
select t.throws($$select * from create_invitation('$$ || :'org_a' || $$', 'n@x.com', 'operator')$$, 'forbidden');
select t.throws($$select set_member_role('$$ || :'org_a' || $$', 'a0000000-0000-0000-0000-000000000002', 'operator')$$, 'forbidden');
select t.eq('operador não vê assinatura', (select count(*)::int from subscriptions), 0);
select t.eq('operador não vê auditoria', (select count(*)::int from audit_logs), 0);
-- operador registra saída e pode desfazer a própria (2 min)
select id as op_mov from register_movement(:'p1', 'sale', 1) \gset
select reverse_movement(:'op_mov', 'Desfeito');
select t.logout();

-- ---------------------------------------------------------------- papéis: admin não mexe no owner; transferência
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
select t.throws($$select set_member_role('$$ || :'org_a' || $$', 'a0000000-0000-0000-0000-000000000001', 'operator')$$, 'cannot_change_owner');
select t.throws($$select remove_member('$$ || :'org_a' || $$', 'a0000000-0000-0000-0000-000000000001')$$, 'owner_must_transfer');
select t.throws($$select transfer_ownership('$$ || :'org_a' || $$', 'a0000000-0000-0000-0000-000000000003')$$, 'forbidden');
select t.eq('admin não altera dados da empresa', t.rows($$update organizations set name = 'x' where id = '$$ || :'org_a' || $$'$$), 0);
select t.eq('admin não vê assinatura', (select count(*)::int from subscriptions), 0);
select t.eq('admin vê custo', (select count(cost_price)::int from v_stock_overview), 1);
select t.eq('admin vê auditoria', (select count(*)::int from audit_logs) > 0, true);
select t.logout();

select t.login('a0000000-0000-0000-0000-000000000001', 'owner.a@x.com');
select transfer_ownership(:'org_a', 'a0000000-0000-0000-0000-000000000002');
select t.eq('novo owner', (select role::text from memberships where user_id = 'a0000000-0000-0000-0000-000000000002'), 'owner');
select t.eq('antigo owner virou admin', (select role::text from memberships where user_id = 'a0000000-0000-0000-0000-000000000001'), 'admin');
select t.eq('sempre um owner só', (select count(*)::int from memberships where organization_id = :'org_a' and role = 'owner'), 1);
select t.logout();

-- ---------------------------------------------------------------- assinatura: trial vencido = modo leitura
update subscriptions set trial_ends_at = now() - interval '1 day' where organization_id = :'org_a';
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'purchase', 1)$$, 'subscription_inactive');
select t.throws($$insert into products (organization_id, name) values ('$$ || :'org_a' || $$', 'Novo')$$, 'subscription_inactive');
select t.eq('modo leitura ainda lê produtos', (select count(*)::int from products), 1);
select t.eq('modo leitura ainda lê histórico', (select count(*)::int from v_movements) > 0, true);
select t.logout();
update subscriptions set status = 'active' where organization_id = :'org_a';
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
select register_movement(:'p1', 'purchase', 1);
select t.logout();

-- ---------------------------------------------------------------- limite do plano Essencial (300 produtos)
update subscriptions set plan = 'essential' where organization_id = :'org_a';
update plan_limits set max_products = 2 where plan = 'essential';
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
insert into products (organization_id, name) values (:'org_a', 'Segundo');
select t.throws($$insert into products (organization_id, name) values ('$$ || :'org_a' || $$', 'Terceiro')$$, 'plan_limit_products');
select t.logout();

-- ---------------------------------------------------------------- estoque negativo opcional
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');
select t.throws($$select register_movement('$$ || :'p1' || $$', 'sale', 1000)$$, 'insufficient_stock');
update organizations set allow_negative_stock = true where id = :'org_a';
select t.eq('empresa pode permitir saldo negativo', (select balance_after < 0 from register_movement(:'p1', 'sale', 1000)), true);
select t.logout();

-- ---------------------------------------------------------------- anon não vê nada
select t.login('00000000-0000-0000-0000-000000000000', 'x@x.com');
reset role; set role anon;
select t.throws($$select count(*) from products$$, 'permission denied');
select t.throws($$select register_movement('00000000-0000-0000-0000-000000000000', 'purchase', 1)$$, 'permission denied');
reset role;

-- ---------------------------------------------------------------- LGPD: owner exclui a empresa
select t.login('a0000000-0000-0000-0000-000000000002', 'admin.a@x.com');  -- agora é o owner
select delete_organization(:'org_a');
select t.logout();
select t.eq('empresa e movimentações removidas', (select count(*)::int from stock_movements) + (select count(*)::int from organizations where id = :'org_a'), 0);
\echo '✔ testes SQL ok'

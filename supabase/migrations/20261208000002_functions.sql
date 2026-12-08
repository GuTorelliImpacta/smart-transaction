-- Smart Transaction · funções de apoio, gatilhos e RPCs transacionais

-- ================================================================ helpers de permissão
create function public.is_member(org uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = auth.uid()
  );
$$;

create function public.has_role(org uuid, roles text[]) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = org and m.user_id = auth.uid() and m.role::text = any (roles)
  );
$$;

create function public.shares_org_with(other uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.memberships a
    join public.memberships b on b.organization_id = a.organization_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- Empresa pode escrever? trial vigente, ativa, ou past_due há até 7 dias.
create function public.org_can_write(org uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.subscriptions s
    where s.organization_id = org
      and (
        (s.status = 'trialing' and s.trial_ends_at > now())
        or s.status = 'active'
        or (s.status = 'past_due' and coalesce(s.current_period_end, now()) + interval '7 days' > now())
      )
  );
$$;

-- ================================================================ signup
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ================================================================ auditoria
create function public.audit_row() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
  v_id uuid;
  v_diff jsonb;
  v_row jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  v_org := (v_row ->> tg_argv[0])::uuid;
  v_id := (v_row ->> 'id')::uuid;

  -- empresa já removida (cascata): nada a auditar
  if not exists (select 1 from public.organizations where id = v_org) then
    return coalesce(new, old);
  end if;

  if tg_op = 'UPDATE' then
    select jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value))
      into v_diff
    from jsonb_each(to_jsonb(new)) n
    join jsonb_each(to_jsonb(old)) o using (key)
    where n.value is distinct from o.value
      and n.key not in ('updated_at', 'current_stock');
    if v_diff is null then
      return new;
    end if;
  elsif tg_op = 'INSERT' then
    v_diff := v_row;
  else
    v_diff := v_row;
  end if;

  insert into public.audit_logs (organization_id, actor_id, entity, entity_id, action, diff)
  values (v_org, auth.uid(), tg_table_name, v_id, lower(tg_op), v_diff);
  return coalesce(new, old);
end $$;

create trigger audit_products after insert or update or delete on public.products
  for each row execute function public.audit_row('organization_id');
create trigger audit_memberships after insert or update or delete on public.memberships
  for each row execute function public.audit_row('organization_id');
create trigger audit_organizations after update on public.organizations
  for each row execute function public.audit_row('id');

-- ================================================================ produtos: guarda do saldo e limites do plano
create function public.products_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_max integer;
  v_count integer;
  v_flag boolean := coalesce(current_setting('app.allow_stock_write', true), 'off') = 'on';
begin
  if tg_op = 'INSERT' then
    if not v_flag then
      new.current_stock := 0; -- saldo nunca é digitado: nasce zerado e só muda por movimentação
      if auth.uid() is not null and not public.org_can_write(new.organization_id) then
        raise exception 'subscription_inactive' using errcode = 'P0001';
      end if;
      select pl.max_products into v_max
      from public.subscriptions s join public.plan_limits pl on pl.plan = s.plan
      where s.organization_id = new.organization_id;
      if v_max is not null then
        select count(*) into v_count from public.products
        where organization_id = new.organization_id and not is_archived;
        if v_count >= v_max then
          raise exception 'plan_limit_products' using errcode = 'P0001', detail = v_max::text;
        end if;
      end if;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.current_stock is distinct from old.current_stock and not v_flag then
      raise exception 'stock_is_read_only' using errcode = 'P0001';
    end if;
    if new.organization_id is distinct from old.organization_id then
      raise exception 'organization_is_immutable' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

create trigger products_guard before insert or update on public.products
  for each row execute function public.products_guard();

-- ================================================================ movimentações: imutável
create function public.stock_movements_immutable() returns trigger
language plpgsql as $$
begin
  if coalesce(current_setting('app.allow_org_delete', true), 'off') = 'on' and tg_op = 'DELETE' then
    return old;
  end if;
  raise exception 'movements_are_immutable' using errcode = 'P0001';
end $$;

create trigger stock_movements_no_change before update or delete on public.stock_movements
  for each row execute function public.stock_movements_immutable();
create trigger stock_movements_no_truncate before truncate on public.stock_movements
  for each statement execute function public.stock_movements_immutable();

-- ================================================================ register_movement
create function public.register_movement(
  p_product_id uuid,
  p_type public.movement_type,
  p_quantity numeric,
  p_unit_value numeric default null,
  p_reason text default null,
  p_note text default null,
  p_occurred_at timestamptz default null,
  p_idempotency_key uuid default null
) returns public.stock_movements
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_prod public.products;
  v_org public.organizations;
  v_role public.member_role;
  v_existing public.stock_movements;
  v_row public.stock_movements;
  v_dir smallint;
  v_qty numeric;
  v_diff numeric;
  v_balance numeric;
  v_cost numeric := 0;
  v_price numeric := 0;
  v_total numeric;
  v_when timestamptz := now();
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_type = 'reversal' then
    raise exception 'use_reverse_movement' using errcode = 'P0001';
  end if;

  -- 3. trava a linha do produto (serializa concorrência e cliques duplos)
  select * into v_prod from public.products where id = p_product_id for update;
  if not found then
    raise exception 'product_not_found' using errcode = 'P0001';
  end if;

  -- 1. membro da empresa e papel permitido
  select m.role into v_role from public.memberships m
  where m.organization_id = v_prod.organization_id and m.user_id = v_uid;
  if v_role is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_type = 'adjustment' and v_role = 'operator' then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- idempotência (depois do lock: chamadas simultâneas se enfileiram)
  if p_idempotency_key is not null then
    select * into v_existing from public.stock_movements
    where organization_id = v_prod.organization_id and idempotency_key = p_idempotency_key;
    if found then
      return v_existing;
    end if;
  end if;

  -- 2. assinatura ativa ou em trial
  if not public.org_can_write(v_prod.organization_id) then
    raise exception 'subscription_inactive' using errcode = 'P0001';
  end if;
  if v_prod.is_archived then
    raise exception 'product_archived' using errcode = 'P0001';
  end if;
  select * into v_org from public.organizations where id = v_prod.organization_id;

  if p_quantity is null or p_quantity < 0 or (p_type <> 'adjustment' and p_quantity = 0) then
    raise exception 'invalid_quantity' using errcode = 'P0001';
  end if;
  v_qty := round(p_quantity, 3);
  if p_unit_value is not null and p_unit_value < 0 then
    raise exception 'invalid_value' using errcode = 'P0001';
  end if;
  if p_type = 'loss' and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  -- data retroativa: só owner/admin, até 7 dias
  if p_occurred_at is not null and v_role in ('owner', 'admin') then
    if p_occurred_at > now() + interval '5 minutes' then
      raise exception 'invalid_date' using errcode = 'P0001';
    end if;
    if p_occurred_at < now() - interval '7 days' then
      raise exception 'date_too_old' using errcode = 'P0001';
    end if;
    v_when := p_occurred_at;
  end if;

  case p_type
    when 'purchase' then
      v_dir := 1;
      v_cost := coalesce(p_unit_value, v_prod.cost_price);
    when 'sale' then
      v_dir := -1;
      v_price := coalesce(p_unit_value, v_prod.sale_price);
      v_cost := v_prod.cost_price;
    when 'loss' then
      v_dir := -1;
      v_cost := v_prod.cost_price;
    when 'adjustment' then
      v_diff := v_qty - v_prod.current_stock; -- p_quantity é o saldo contado
      if v_diff = 0 then
        raise exception 'no_difference' using errcode = 'P0001';
      end if;
      v_dir := sign(v_diff);
      v_qty := abs(v_diff);
      v_cost := v_prod.cost_price;
  end case;

  v_balance := v_prod.current_stock + v_dir * v_qty;
  -- 4. saldo negativo
  if v_balance < 0 and not v_org.allow_negative_stock then
    raise exception 'insufficient_stock' using errcode = 'P0001',
      detail = v_prod.current_stock::text, hint = v_prod.unit::text;
  end if;

  v_total := round(v_qty * case when p_type = 'sale' then v_price else v_cost end, 2);

  -- 5 e 6. grava e atualiza o saldo
  perform set_config('app.allow_stock_write', 'on', true);
  insert into public.stock_movements (
    organization_id, product_id, type, quantity, direction, unit_cost, unit_price,
    total_value, balance_after, reason, note, idempotency_key, created_by, occurred_at
  ) values (
    v_prod.organization_id, v_prod.id, p_type, v_qty, v_dir, v_cost, v_price,
    v_total, v_balance, nullif(btrim(p_reason), ''), nullif(btrim(p_note), ''),
    p_idempotency_key, v_uid, v_when
  ) returning * into v_row;

  update public.products set current_stock = v_balance where id = v_prod.id;
  perform set_config('app.allow_stock_write', 'off', true);

  return v_row;
end $$;

-- ================================================================ reverse_movement
create function public.reverse_movement(
  p_movement_id uuid,
  p_reason text,
  p_idempotency_key uuid default null
) returns public.stock_movements
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_orig public.stock_movements;
  v_prod public.products;
  v_org public.organizations;
  v_role public.member_role;
  v_existing public.stock_movements;
  v_row public.stock_movements;
  v_dir smallint;
  v_balance numeric;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required' using errcode = 'P0001';
  end if;

  select * into v_orig from public.stock_movements where id = p_movement_id;
  if not found then
    raise exception 'movement_not_found' using errcode = 'P0001';
  end if;

  select * into v_prod from public.products where id = v_orig.product_id for update;

  select m.role into v_role from public.memberships m
  where m.organization_id = v_orig.organization_id and m.user_id = v_uid;
  if v_role is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- operador só desfaz o que ele mesmo lançou nos últimos 2 minutos (botão Desfazer)
  if v_role = 'operator' and not (v_orig.created_by = v_uid and v_orig.created_at > now() - interval '2 minutes') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_idempotency_key is not null then
    select * into v_existing from public.stock_movements
    where organization_id = v_orig.organization_id and idempotency_key = p_idempotency_key;
    if found then
      return v_existing;
    end if;
  end if;

  if not public.org_can_write(v_orig.organization_id) then
    raise exception 'subscription_inactive' using errcode = 'P0001';
  end if;
  if v_orig.type = 'reversal' then
    raise exception 'cannot_reverse_reversal' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.stock_movements r where r.reversed_movement_id = v_orig.id) then
    raise exception 'already_reversed' using errcode = 'P0001';
  end if;

  select * into v_org from public.organizations where id = v_orig.organization_id;
  v_dir := -v_orig.direction;
  v_balance := v_prod.current_stock + v_dir * v_orig.quantity;
  if v_balance < 0 and not v_org.allow_negative_stock then
    raise exception 'insufficient_stock' using errcode = 'P0001',
      detail = v_prod.current_stock::text, hint = v_prod.unit::text;
  end if;

  perform set_config('app.allow_stock_write', 'on', true);
  insert into public.stock_movements (
    organization_id, product_id, type, quantity, direction, unit_cost, unit_price,
    total_value, balance_after, reason, reversed_movement_id, idempotency_key, created_by, occurred_at
  ) values (
    v_orig.organization_id, v_orig.product_id, 'reversal', v_orig.quantity, v_dir, v_orig.unit_cost,
    v_orig.unit_price, v_orig.total_value, v_balance, btrim(p_reason), v_orig.id,
    p_idempotency_key, v_uid, now()
  ) returning * into v_row;

  update public.products set current_stock = v_balance where id = v_prod.id;
  perform set_config('app.allow_stock_write', 'off', true);

  return v_row;
end $$;

-- ================================================================ register_batch_movements
-- p_items: [{product_id, type, quantity, unit_value?, reason?, note?, occurred_at?}]
create function public.register_batch_movements(
  p_items jsonb,
  p_idempotency_key uuid default null
) returns setof public.stock_movements
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_item record;
  v_key uuid;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'invalid_items' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 200 then
    raise exception 'too_many_items' using errcode = 'P0001';
  end if;

  -- ordena por produto para evitar deadlock entre lotes concorrentes
  for v_item in
    select e.value as item, e.ordinality as idx
    from jsonb_array_elements(p_items) with ordinality e
    order by (e.value ->> 'product_id'), e.ordinality
  loop
    v_key := case when p_idempotency_key is null then null
                  else md5(p_idempotency_key::text || ':' || v_item.idx::text)::uuid end;
    return next public.register_movement(
      (v_item.item ->> 'product_id')::uuid,
      (v_item.item ->> 'type')::public.movement_type,
      (v_item.item ->> 'quantity')::numeric,
      (v_item.item ->> 'unit_value')::numeric,
      v_item.item ->> 'reason',
      v_item.item ->> 'note',
      (v_item.item ->> 'occurred_at')::timestamptz,
      v_key
    );
  end loop;
  return;
end $$;

-- ================================================================ empresa
create function public.segment_categories(p_segment text) returns text[]
language sql immutable as $$
  select case p_segment
    when 'mercearia'  then array['Mercearia','Bebidas','Limpeza','Higiene','Hortifruti','Frios']
    when 'padaria'    then array['Insumos','Embalagens','Bebidas','Produtos prontos']
    when 'pizzaria'   then array['Insumos','Bebidas','Embalagens','Molhos e temperos']
    when 'adega'      then array['Cervejas','Vinhos','Destilados','Refrigerantes','Gelo e extras']
    when 'autopecas'  then array['Peças','Lubrificantes','Filtros','Acessórios','Ferramentas']
    when 'barbearia'  then array['Produtos de revenda','Descartáveis','Cosméticos','Ferramentas']
    when 'roupas'     then array['Camisetas','Calças','Calçados','Acessórios']
    else array['Geral']
  end;
$$;

create function public.create_organization(
  p_name text,
  p_segment text default 'outro',
  p_phone text default null,
  p_city text default null,
  p_state text default null,
  p_document text default null,
  p_logo_url text default null
) returns public.organizations
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_org public.organizations;
  v_cat text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) < 2 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, trade_name, segment, phone, city, state, document, logo_url, created_by)
  values (btrim(p_name), btrim(p_name), coalesce(p_segment, 'outro'), nullif(btrim(p_phone), ''),
          nullif(btrim(p_city), ''), nullif(upper(btrim(p_state)), ''), nullif(btrim(p_document), ''),
          p_logo_url, v_uid)
  returning * into v_org;

  insert into public.memberships (organization_id, user_id, role) values (v_org.id, v_uid, 'owner');

  insert into public.subscriptions (organization_id, plan, status, trial_ends_at)
  values (v_org.id, 'trial', 'trialing', now() + interval '14 days');

  foreach v_cat in array public.segment_categories(v_org.segment) loop
    insert into public.categories (organization_id, name) values (v_org.id, v_cat);
  end loop;

  update public.profiles set last_organization_id = v_org.id where id = v_uid;
  return v_org;
end $$;

create function public.delete_organization(p_org uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.has_role(p_org, array['owner']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform set_config('app.allow_org_delete', 'on', true);
  delete from public.stock_movements where organization_id = p_org;
  delete from public.organizations where id = p_org;
  perform set_config('app.allow_org_delete', 'off', true);
end $$;

-- ================================================================ equipe
create function public.create_invitation(p_org uuid, p_email text, p_role public.member_role)
returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_max integer;
  v_used integer;
  v_id uuid;
  v_exp timestamptz := now() + interval '7 days';
begin
  if not public.has_role(p_org, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role = 'owner' then
    raise exception 'cannot_invite_owner' using errcode = 'P0001';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'invalid_email' using errcode = 'P0001';
  end if;
  if not public.org_can_write(p_org) then
    raise exception 'subscription_inactive' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from public.memberships m join auth.users u on u.id = m.user_id
    where m.organization_id = p_org and lower(u.email) = v_email
  ) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;

  -- reenvio: revoga convites pendentes anteriores do mesmo e-mail
  update public.invitations set revoked_at = now()
  where organization_id = p_org and lower(email) = v_email and accepted_at is null and revoked_at is null;

  select pl.max_users into v_max
  from public.subscriptions s join public.plan_limits pl on pl.plan = s.plan
  where s.organization_id = p_org;
  if v_max is not null then
    select (select count(*) from public.memberships where organization_id = p_org)
         + (select count(*) from public.invitations
            where organization_id = p_org and accepted_at is null and revoked_at is null and invitations.expires_at > now())
      into v_used;
    if v_used >= v_max then
      raise exception 'plan_limit_users' using errcode = 'P0001', detail = v_max::text;
    end if;
  end if;

  insert into public.invitations (organization_id, email, role, token_hash, expires_at, invited_by)
  values (p_org, v_email, p_role, sha256(convert_to(v_token, 'UTF8')), v_exp, v_uid)
  returning id into v_id;

  return query select v_id, v_token, v_exp;
end $$;

create function public.get_invitation(p_token text)
returns table (organization_name text, email text, role public.member_role, status text)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.name, i.email, i.role,
    case
      when i.accepted_at is not null then 'accepted'
      when i.revoked_at is not null then 'revoked'
      when i.expires_at < now() then 'expired'
      else 'pending'
    end
  from public.invitations i
  join public.organizations o on o.id = i.organization_id
  where i.token_hash = sha256(convert_to(p_token, 'UTF8'));
$$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_inv public.invitations;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select * into v_inv from public.invitations
  where token_hash = sha256(convert_to(p_token, 'UTF8')) for update;
  if not found or v_inv.revoked_at is not null or v_inv.accepted_at is not null or v_inv.expires_at < now() then
    raise exception 'invitation_invalid' using errcode = 'P0001';
  end if;
  if lower(v_inv.email) <> v_email then
    raise exception 'invitation_email_mismatch' using errcode = 'P0001';
  end if;

  insert into public.memberships (organization_id, user_id, role)
  values (v_inv.organization_id, v_uid, v_inv.role)
  on conflict (organization_id, user_id) do nothing;

  update public.invitations set accepted_at = now() where id = v_inv.id;
  update public.profiles set last_organization_id = v_inv.organization_id where id = v_uid;
  return v_inv.organization_id;
end $$;

create function public.revoke_invitation(p_invitation_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.invitations where id = p_invitation_id;
  if v_org is null or not public.has_role(v_org, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.invitations set revoked_at = now()
  where id = p_invitation_id and accepted_at is null and revoked_at is null;
end $$;

create function public.set_member_role(p_org uuid, p_user uuid, p_role public.member_role) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_target public.member_role;
begin
  if not public.has_role(p_org, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role = 'owner' then
    raise exception 'use_transfer_ownership' using errcode = 'P0001';
  end if;
  select role into v_target from public.memberships where organization_id = p_org and user_id = p_user;
  if v_target is null then
    raise exception 'member_not_found' using errcode = 'P0001';
  end if;
  if v_target = 'owner' then
    raise exception 'cannot_change_owner' using errcode = 'P0001';
  end if;
  update public.memberships set role = p_role where organization_id = p_org and user_id = p_user;
end $$;

create function public.remove_member(p_org uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_target public.member_role;
  v_self boolean := (p_user = auth.uid());
begin
  select role into v_target from public.memberships where organization_id = p_org and user_id = p_user;
  if v_target is null then
    raise exception 'member_not_found' using errcode = 'P0001';
  end if;
  if v_target = 'owner' then
    raise exception 'owner_must_transfer' using errcode = 'P0001';
  end if;
  if not v_self and not public.has_role(p_org, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.memberships where organization_id = p_org and user_id = p_user;
  update public.profiles set last_organization_id = null
  where id = p_user and last_organization_id = p_org;
end $$;

create function public.transfer_ownership(p_org uuid, p_new_owner uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.has_role(p_org, array['owner']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_new_owner = auth.uid() or not exists (
    select 1 from public.memberships where organization_id = p_org and user_id = p_new_owner
  ) then
    raise exception 'member_not_found' using errcode = 'P0001';
  end if;
  update public.memberships set role = 'admin' where organization_id = p_org and user_id = auth.uid();
  update public.memberships set role = 'owner' where organization_id = p_org and user_id = p_new_owner;
end $$;

create function public.set_current_organization(p_org uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.is_member(p_org) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.profiles set last_organization_id = p_org where id = auth.uid();
end $$;

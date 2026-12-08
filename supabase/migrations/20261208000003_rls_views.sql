-- Smart Transaction · RLS em todas as tabelas, views do dashboard e grants

alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;
alter table public.plan_limits enable row level security;
alter table public.subscriptions enable row level security;
alter table public.stripe_events enable row level security;
alter table public.audit_logs enable row level security;

-- profiles: o próprio e colegas de empresa
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_org_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and (last_organization_id is null or public.is_member(last_organization_id)));

-- organizations: membros leem; só owner altera; criação via create_organization
create policy organizations_select on public.organizations for select to authenticated
  using (public.is_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (public.has_role(id, array['owner']))
  with check (public.has_role(id, array['owner']));

-- memberships: leitura entre colegas; escrita só pelas RPCs (set_member_role, remove_member...)
create policy memberships_select on public.memberships for select to authenticated
  using (public.is_member(organization_id));

-- invitations: owner e admin leem; escrita só por RPC
create policy invitations_select on public.invitations for select to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));

-- categories
create policy categories_select on public.categories for select to authenticated
  using (public.is_member(organization_id));
create policy categories_insert on public.categories for insert to authenticated
  with check (public.has_role(organization_id, array['owner', 'admin']));
create policy categories_update on public.categories for update to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']))
  with check (public.has_role(organization_id, array['owner', 'admin']));
create policy categories_delete on public.categories for delete to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));

-- products: tabela base só para owner/admin (tem custo); operador usa v_products_public
create policy products_select on public.products for select to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));
create policy products_insert on public.products for insert to authenticated
  with check (public.has_role(organization_id, array['owner', 'admin']));
create policy products_update on public.products for update to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']))
  with check (public.has_role(organization_id, array['owner', 'admin']));
create policy products_delete on public.products for delete to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));

-- stock_movements: leitura owner/admin na tabela (tem custo); todos via v_movements; sem escrita direta
create policy stock_movements_select on public.stock_movements for select to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));

-- planos: leitura livre para logados
create policy plan_limits_select on public.plan_limits for select to authenticated using (true);

-- subscriptions: só owner lê; escrita apenas service role (webhook)
create policy subscriptions_select on public.subscriptions for select to authenticated
  using (public.has_role(organization_id, array['owner']));

-- audit_logs: owner e admin leem; escrita só por gatilho
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.has_role(organization_id, array['owner', 'admin']));

-- ================================================================ views
-- Observação: estas views NÃO usam security_invoker de propósito. O operador não pode ler as
-- tabelas base (têm custo); a view roda como dono, filtra por is_member() e zera as colunas de
-- custo com has_role(). Resultado: o operador nunca recebe custo, nem pela API.

create view public.v_products_public as
select p.id, p.organization_id, p.category_id, p.name, p.description, p.sku, p.barcode, p.unit,
       p.sale_price, p.min_stock, p.current_stock, p.image_path, p.is_archived,
       p.created_at, p.updated_at
from public.products p
where public.is_member(p.organization_id);

create view public.v_stock_overview as
select p.id, p.organization_id, p.category_id, p.name, p.sku, p.barcode, p.unit, p.image_path,
       p.is_archived, p.sale_price, p.min_stock, p.current_stock,
       case when public.has_role(p.organization_id, array['owner', 'admin']) then p.cost_price end as cost_price,
       case when public.has_role(p.organization_id, array['owner', 'admin'])
            then round(greatest(p.current_stock, 0) * p.cost_price, 2) end as stock_value,
       case
         when p.current_stock <= 0 then 'zero'
         when p.current_stock <= p.min_stock then 'low'
         else 'ok'
       end as status,
       case
         when p.current_stock > p.min_stock then 0
         else greatest(1, ceil(p.min_stock * 2 - p.current_stock))
       end as suggested_qty
from public.products p
where public.is_member(p.organization_id);

-- Linhas do livro-razão com nome do produto, autor, estorno e custo oculto para operador.
create view public.v_movements as
select m.id, m.organization_id, m.product_id, p.name as product_name, p.unit as product_unit,
       p.category_id, m.type, m.quantity, m.direction,
       case when adm.is_admin then m.unit_cost end as unit_cost,
       m.unit_price,
       case when adm.is_admin or m.type = 'sale' or o.type = 'sale' then m.total_value end as total_value,
       m.balance_after, m.reason, m.note, m.reversed_movement_id, m.created_by,
       pr.full_name as created_by_name, m.occurred_at, m.created_at,
       exists (select 1 from public.stock_movements r where r.reversed_movement_id = m.id) as is_reversed,
       (select r.id from public.stock_movements r where r.reversed_movement_id = m.id) as reversal_id
from public.stock_movements m
join public.products p on p.id = m.product_id
left join public.stock_movements o on o.id = m.reversed_movement_id
left join public.profiles pr on pr.id = m.created_by
cross join lateral (select public.has_role(m.organization_id, array['owner', 'admin']) as is_admin) adm
where public.is_member(m.organization_id);

-- Efeito líquido por tipo: estorno conta contra o tipo do original.
create view public.v_movement_effects as
select m.organization_id, m.product_id, m.occurred_at,
       (m.occurred_at at time zone org.timezone)::date as day,
       coalesce(o.type, m.type) as effect_type,
       case when m.type = 'reversal' then -1 else 1 end as sign,
       m.quantity,
       case when adm.is_admin or coalesce(o.type, m.type) = 'sale' then m.total_value end as value,
       coalesce(o.reason, m.reason) as reason
from public.stock_movements m
join public.organizations org on org.id = m.organization_id
left join public.stock_movements o on o.id = m.reversed_movement_id
cross join lateral (select public.has_role(m.organization_id, array['owner', 'admin']) as is_admin) adm
where public.is_member(m.organization_id) and coalesce(o.type, m.type) <> 'adjustment';

create view public.v_daily_movements as
select organization_id, day,
  sum(sign * quantity) filter (where effect_type = 'purchase') as purchase_qty,
  sum(sign * quantity) filter (where effect_type = 'sale') as sale_qty,
  sum(sign * quantity) filter (where effect_type = 'loss') as loss_qty,
  sum(sign * value) filter (where effect_type = 'purchase') as purchase_value,
  sum(sign * value) filter (where effect_type = 'sale') as sale_value,
  sum(sign * value) filter (where effect_type = 'loss') as loss_value
from public.v_movement_effects
group by organization_id, day;

create view public.v_top_products_30d as
select * from (
  select e.organization_id, e.product_id, p.name, p.unit,
         sum(e.sign * e.quantity) as qty_sold,
         sum(e.sign * e.value) as value_sold,
         row_number() over (partition by e.organization_id order by sum(e.sign * e.quantity) desc) as rank
  from public.v_movement_effects e
  join public.products p on p.id = e.product_id
  where e.effect_type = 'sale' and e.occurred_at >= now() - interval '30 days'
  group by e.organization_id, e.product_id, p.name, p.unit
  having sum(e.sign * e.quantity) > 0
) t where rank <= 10;

-- KPIs do dashboard em uma chamada
create function public.dashboard_kpis(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_admin boolean := public.has_role(p_org, array['owner', 'admin']);
  v_tz text;
  v_today date;
  v_result jsonb;
begin
  if not public.is_member(p_org) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select timezone into v_tz from public.organizations where id = p_org;
  v_today := (now() at time zone v_tz)::date;

  select jsonb_build_object(
    'stock_value', case when v_admin then (select coalesce(sum(round(greatest(current_stock, 0) * cost_price, 2)), 0)
                                           from public.products where organization_id = p_org and not is_archived) end,
    'products_count', (select count(*) from public.products where organization_id = p_org and not is_archived),
    'low_count', (select count(*) from public.products where organization_id = p_org and not is_archived
                  and current_stock > 0 and current_stock <= min_stock),
    'zero_count', (select count(*) from public.products where organization_id = p_org and not is_archived
                   and current_stock <= 0),
    'sales_today_qty', (select coalesce(sum(sign * quantity), 0) from public.v_movement_effects
                        where organization_id = p_org and effect_type = 'sale' and day = v_today),
    'sales_today_value', (select coalesce(sum(sign * value), 0) from public.v_movement_effects
                          where organization_id = p_org and effect_type = 'sale' and day = v_today),
    'loss_month_value', case when v_admin then (select coalesce(sum(sign * value), 0) from public.v_movement_effects
                          where organization_id = p_org and effect_type = 'loss'
                            and date_trunc('month', day) = date_trunc('month', v_today)) end,
    'loss_by_reason', case when v_admin then (
        select coalesce(jsonb_agg(jsonb_build_object('reason', r.reason, 'qty', r.qty, 'value', r.value) order by r.value desc), '[]'::jsonb)
        from (select coalesce(reason, 'outro') as reason, sum(sign * quantity) as qty, sum(sign * value) as value
              from public.v_movement_effects
              where organization_id = p_org and effect_type = 'loss'
                and date_trunc('month', day) = date_trunc('month', v_today)
              group by 1 having sum(sign * quantity) > 0) r) end,
    'sparkline_sales', (
        select coalesce(jsonb_agg(coalesce(d.q, 0) order by g.day), '[]'::jsonb)
        from (select generate_series(v_today - 6, v_today, interval '1 day')::date as day) g
        left join (select day, sum(sign * quantity) as q from public.v_movement_effects
                   where organization_id = p_org and effect_type = 'sale' group by day) d on d.day = g.day)
  ) into v_result;
  return v_result;
end $$;

-- ================================================================ grants
revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;

grant select on public.profiles, public.organizations, public.memberships, public.invitations,
  public.categories, public.products, public.stock_movements, public.plan_limits,
  public.subscriptions, public.audit_logs to authenticated;
grant update (full_name, phone, avatar_url, last_organization_id) on public.profiles to authenticated;
grant update (name, trade_name, document, segment, phone, city, state, logo_url, timezone, allow_negative_stock)
  on public.organizations to authenticated;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.products to authenticated;
-- movimentações, assinaturas, convites, memberships e auditoria: sem escrita direta.

grant select on public.v_products_public, public.v_stock_overview, public.v_movements,
  public.v_movement_effects, public.v_daily_movements, public.v_top_products_30d to authenticated;

-- funções: nada executável por anon/public; só as RPCs e auxiliares de RLS para usuários logados
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_member(uuid), public.has_role(uuid, text[]), public.shares_org_with(uuid), public.org_can_write(uuid),
  public.register_movement(uuid, public.movement_type, numeric, numeric, text, text, timestamptz, uuid),
  public.reverse_movement(uuid, text, uuid),
  public.register_batch_movements(jsonb, uuid),
  public.create_organization(text, text, text, text, text, text, text),
  public.delete_organization(uuid),
  public.create_invitation(uuid, text, public.member_role),
  public.get_invitation(text), public.accept_invitation(text), public.revoke_invitation(uuid),
  public.set_member_role(uuid, uuid, public.member_role), public.remove_member(uuid, uuid),
  public.transfer_ownership(uuid, uuid), public.set_current_organization(uuid),
  public.dashboard_kpis(uuid), public.segment_categories(text)
to authenticated;

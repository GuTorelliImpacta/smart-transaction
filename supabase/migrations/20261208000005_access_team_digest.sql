-- Smart Transaction · acesso por empresa, lista de equipe e resumo diário

-- Estado de acesso da empresa para qualquer membro (a tabela subscriptions é só do owner).
create function public.org_access(p_org uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_role public.member_role;
  v_result jsonb;
begin
  select role into v_role from public.memberships where organization_id = p_org and user_id = auth.uid();
  if v_role is null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'status', s.status,
    'plan', s.plan,
    'plan_label', pl.label,
    'trial_ends_at', s.trial_ends_at,
    'current_period_end', s.current_period_end,
    'can_write', public.org_can_write(p_org),
    'max_users', pl.max_users,
    'max_products', pl.max_products,
    'has_customer', s.customer_id is not null,
    'role', v_role
  ) into v_result
  from public.subscriptions s join public.plan_limits pl on pl.plan = s.plan
  where s.organization_id = p_org;
  return v_result;
end $$;

-- Equipe com e-mail (auth.users não é exposto): só owner e admin.
create function public.list_members(p_org uuid)
returns table (user_id uuid, role public.member_role, full_name text, email text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.has_role(p_org, array['owner', 'admin']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select m.user_id, m.role, p.full_name, u.email::text, m.created_at
    from public.memberships m
    join auth.users u on u.id = m.user_id
    left join public.profiles p on p.id = m.user_id
    where m.organization_id = p_org
    order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, p.full_name;
end $$;

-- Alvos do resumo diário (7h no fuso da empresa). Só service_role executa.
create function public.digest_targets()
returns table (organization_id uuid, organization_name text, recipients text[], items jsonb)
language sql stable security definer set search_path = public, pg_temp as $$
  select o.id, coalesce(o.trade_name, o.name),
    (select array_agg(u.email::text) from public.memberships m join auth.users u on u.id = m.user_id
      where m.organization_id = o.id and m.role in ('owner', 'admin')),
    (select jsonb_agg(jsonb_build_object('name', p.name, 'unit', p.unit, 'stock', p.current_stock,
                                          'min', p.min_stock, 'status', case when p.current_stock <= 0 then 'zero' else 'low' end)
                      order by p.current_stock)
       from public.products p
      where p.organization_id = o.id and not p.is_archived and p.current_stock <= p.min_stock)
  from public.organizations o
  join public.subscriptions s on s.organization_id = o.id
  join public.plan_limits pl on pl.plan = s.plan
  where pl.email_digest
    and (s.status = 'active' or (s.status = 'trialing' and s.trial_ends_at > now()))
    and extract(hour from (now() at time zone o.timezone)) = 7
    and exists (select 1 from public.products p where p.organization_id = o.id and not p.is_archived
                and p.current_stock <= p.min_stock);
$$;

revoke execute on function public.org_access(uuid), public.list_members(uuid), public.digest_targets() from public, anon, authenticated;
grant execute on function public.org_access(uuid), public.list_members(uuid) to authenticated;
grant execute on function public.digest_targets() to service_role;

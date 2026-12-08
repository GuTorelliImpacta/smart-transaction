insert into auth.users (id, email) values
 ('e0000000-0000-0000-0000-000000000001', 'dono@c.com'),
 ('e0000000-0000-0000-0000-000000000002', 'op@c.com'),
 ('f0000000-0000-0000-0000-000000000001', 'fora@c.com');
select t.login('e0000000-0000-0000-0000-000000000001', 'dono@c.com');
select id as org_c from create_organization('Loja C', 'mercearia') \gset
select token as tk from create_invitation(:'org_c', 'op@c.com', 'operator') \gset
select t.eq('org_access: trial pode escrever', (org_access(:'org_c') ->> 'can_write')::boolean, true);
select t.eq('list_members traz e-mail', (select email from list_members(:'org_c') where role = 'owner'), 'dono@c.com');
select t.eq('get_invitation pendente', (select status from get_invitation(:'tk')), 'pending');
select revoke_invitation((select id from invitations where organization_id = :'org_c' limit 1));
select t.eq('convite revogado', (select status from get_invitation(:'tk')), 'revoked');
select token as tk2 from create_invitation(:'org_c', 'op@c.com', 'operator') \gset
insert into products (organization_id, name, unit, min_stock) values (:'org_c', 'Arroz', 'kg', 5);
select t.logout();
select t.login('e0000000-0000-0000-0000-000000000002', 'op@c.com');
select accept_invitation(:'tk2');
select t.throws($$select * from list_members('$$ || :'org_c' || $$')$$, 'forbidden');
select t.eq('operador vê org_access', (org_access(:'org_c') ->> 'role'), 'operator');
select t.logout();
select t.login('f0000000-0000-0000-0000-000000000001', 'fora@c.com');
select t.throws($$select org_access('$$ || :'org_c' || $$')$$, 'forbidden');
select t.logout();
-- digest: só às 7h locais; força o fuso para que seja 7h agora
update organizations set timezone = 'UTC' where id = :'org_c';
select t.eq('digest sem hora certa não dispara (ou dispara só às 7h)',
  (select count(*)::int from digest_targets()), case when extract(hour from now() at time zone 'UTC') = 7 then 1 else 0 end);
select t.login('e0000000-0000-0000-0000-000000000001', 'dono@c.com');
select t.throws($$select * from digest_targets()$$, 'permission denied');
select t.logout();
reset role;
\echo '✔ acesso/equipe ok'

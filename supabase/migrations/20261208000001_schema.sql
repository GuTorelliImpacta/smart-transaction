-- Smart Transaction · schema base
-- Convenções: snake_case, plural, uuid, timestamptz, numeric(12,2) dinheiro, numeric(12,3) quantidade.

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;

create type public.member_role as enum ('owner', 'admin', 'operator');
create type public.movement_type as enum ('purchase', 'sale', 'loss', 'adjustment', 'reversal');
create type public.product_unit as enum ('un', 'kg', 'g', 'l', 'ml', 'cx', 'pct');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'canceled');

-- ---------------------------------------------------------------- helpers
create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  last_organization_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- organizations
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  trade_name text,
  document text,
  segment text not null default 'outro',
  phone text,
  city text,
  state text check (state is null or char_length(state) = 2),
  logo_url text,
  timezone text not null default 'America/Sao_Paulo',
  allow_negative_stock boolean not null default false,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organizations_updated before update on public.organizations
  for each row execute function public.set_updated_at();

alter table public.profiles
  add constraint profiles_last_org_fk
  foreign key (last_organization_id) references public.organizations (id) on delete set null;

-- ---------------------------------------------------------------- memberships
create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);
-- exatamente um owner por empresa
create unique index memberships_one_owner on public.memberships (organization_id) where role = 'owner';
create index memberships_user_idx on public.memberships (user_id);
create trigger memberships_updated before update on public.memberships
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- invitations
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null,
  role public.member_role not null check (role in ('admin', 'operator')),
  token_hash bytea not null unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  revoked_at timestamptz,
  invited_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invitations_org_idx on public.invitations (organization_id);
create trigger invitations_updated before update on public.invitations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- categories
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default '#2F5BFF',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index categories_org_name_uq on public.categories (organization_id, lower(name));
create trigger categories_updated before update on public.categories
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- products
create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id uuid references public.categories (id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  description text,
  sku text,
  barcode text,
  unit public.product_unit not null default 'un',
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  sale_price numeric(12, 2) not null default 0 check (sale_price >= 0),
  min_stock numeric(12, 3) not null default 0 check (min_stock >= 0),
  current_stock numeric(12, 3) not null default 0,
  image_path text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index products_org_sku_uq on public.products (organization_id, sku) where sku is not null;
create unique index products_org_barcode_uq on public.products (organization_id, barcode) where barcode is not null;
create index products_org_list_idx on public.products (organization_id, is_archived, name);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create trigger products_updated before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- stock_movements (livro-razão)
create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  type public.movement_type not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  direction smallint not null check (direction in (-1, 1)),
  unit_cost numeric(12, 2) not null default 0 check (unit_cost >= 0),
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  total_value numeric(14, 2) not null default 0 check (total_value >= 0),
  balance_after numeric(12, 3) not null,
  reason text,
  note text,
  reversed_movement_id uuid references public.stock_movements (id),
  idempotency_key uuid,
  created_by uuid not null references auth.users (id),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  check ((type = 'reversal') = (reversed_movement_id is not null))
);
create index stock_movements_product_idx
  on public.stock_movements (organization_id, product_id, occurred_at desc);
create index stock_movements_org_time_idx on public.stock_movements (organization_id, occurred_at desc);
create unique index stock_movements_idem_uq
  on public.stock_movements (organization_id, idempotency_key) where idempotency_key is not null;
create unique index stock_movements_one_reversal_uq
  on public.stock_movements (reversed_movement_id) where reversed_movement_id is not null;

-- ---------------------------------------------------------------- planos e assinatura
create table public.plan_limits (
  plan text primary key,
  label text not null,
  max_users integer,          -- null = ilimitado
  max_products integer,       -- null = ilimitado
  email_digest boolean not null default false,
  price_month numeric(10, 2) not null default 0
);
insert into public.plan_limits (plan, label, max_users, max_products, email_digest, price_month) values
  ('trial',     'Teste grátis', 5,  null, true,  0),
  ('essential', 'Essencial',    1,  300,  false, 49),
  ('team',      'Equipe',       5,  null, true,  99);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  provider text not null default 'stripe',
  customer_id text,
  subscription_id text,
  plan text not null default 'trial' references public.plan_limits (plan),
  status public.subscription_status not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index subscriptions_stripe_sub_uq on public.subscriptions (subscription_id) where subscription_id is not null;
create index subscriptions_customer_idx on public.subscriptions (customer_id);
create trigger subscriptions_updated before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- eventos já processados do webhook (idempotência)
create table public.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- auditoria
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_id uuid,
  entity text not null,
  entity_id uuid,
  action text not null,
  diff jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs (organization_id, created_at desc);

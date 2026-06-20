-- ════════════════════════════════════════════════════════════════════
-- 01_schema.sql — Database schema para sa Tasty Distribution System
-- Patakbuhin ito sa Supabase SQL Editor (o psql) BAGO ang 02_rls.sql.
-- ════════════════════════════════════════════════════════════════════

-- ── Enums ────────────────────────────────────────────────────────────
do $$ begin
  create type user_role as enum ('admin', 'provincial', 'city');
exception when duplicate_object then null; end $$;

do $$ begin
  create type commission_status as enum ('pending', 'processing', 'paid', 'failed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type order_status as enum ('pending', 'packed', 'shipped', 'delivered');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payment_status as enum ('awaiting', 'approved', 'rejected');
exception when duplicate_object then null; end $$;


-- ── PSGC Geographic tables ───────────────────────────────────────────
-- Pinupunan ng scripts/import-psgc.mjs galing sa psgc.rootscratch.com
create table if not exists public.provinces (
  code        text primary key,
  name        text not null,
  region_code text
);

create table if not exists public.cities (
  code          text primary key,
  name          text not null,
  province_code text not null references public.provinces(code) on delete cascade
);
create index if not exists idx_cities_province on public.cities(province_code);

create table if not exists public.barangays (
  code      text primary key,
  name      text not null,
  city_code text not null references public.cities(code) on delete cascade
);
create index if not exists idx_barangays_city on public.barangays(city_code);


-- ── Users (distributor accounts na may login) ────────────────────────
-- Naka-link sa auth.users sa pamamagitan ng id. Admin, provincial, city lang.
create table if not exists public.users (
  id                  uuid primary key references auth.users(id) on delete cascade,
  role                user_role not null,
  full_name           text not null,
  contact_number      text,
  email               text not null unique,
  -- Teritoryo (PSGC). Provincial = province; City = province + city.
  province_code       text references public.provinces(code),
  city_code           text references public.cities(code),
  -- Para sa city distributor: ang parent provincial distributor.
  parent_id           uuid references public.users(id) on delete set null,
  -- Payout details (para sa commission disbursement — Phase 6).
  gcash_number        text,
  bank_name           text,
  bank_account_name   text,
  bank_account_number text,
  is_active           boolean not null default true,
  created_at          timestamptz not null default now()
);
create index if not exists idx_users_parent on public.users(parent_id);
create index if not exists idx_users_province on public.users(province_code);
create index if not exists idx_users_city on public.users(city_code);


-- ── Resellers (WALANG login — naka-record lang) ──────────────────────
-- In-eencode ng City Distributor. Isa lang ang active reseller kada barangay.
create table if not exists public.resellers (
  id                  uuid primary key default gen_random_uuid(),
  full_name           text not null,
  contact_number      text,
  -- Sinong City Distributor ang nag-encode/namamahala.
  city_distributor_id uuid not null references public.users(id) on delete cascade,
  -- Teritoryo hanggang barangay (denormalized para sa RLS filtering).
  province_code       text not null references public.provinces(code),
  city_code           text not null references public.cities(code),
  barangay_code       text not null references public.barangays(code),
  is_active           boolean not null default true,
  created_at          timestamptz not null default now()
);
-- STRICT RULE: isang active reseller lang kada barangay.
create unique index if not exists uniq_active_reseller_per_barangay
  on public.resellers(barangay_code)
  where is_active;
create index if not exists idx_resellers_city_dist on public.resellers(city_distributor_id);
create index if not exists idx_resellers_province on public.resellers(province_code);


-- ── Sub-Resellers (WALANG login — ni-recruit ng Reseller) ────────────
create table if not exists public.sub_resellers (
  id             uuid primary key default gen_random_uuid(),
  full_name      text not null,
  contact_number text,
  reseller_id    uuid not null references public.resellers(id) on delete cascade,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);
create index if not exists idx_sub_resellers_reseller on public.sub_resellers(reseller_id);


-- ── Products (locked pricing) ────────────────────────────────────────
create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  variant           text,
  sku               text not null unique,
  description       text,
  image_path        text,            -- path sa 'product-images' storage bucket
  stock_quantity    integer not null default 0,
  -- LOCKED PRICING — Admin lang ang pwedeng magpalit (RLS write = admin only).
  price_provincial  numeric(12,2) not null default 0,
  price_city        numeric(12,2) not null default 0,
  srp               numeric(12,2) not null default 0,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);
create index if not exists idx_products_active on public.products(is_active);


-- ════════════════════════════════════════════════════════════════════
-- Mga sumusunod na tables ay para sa Phase 6 (Reseller Packages,
-- Orders, Commissions). Kasama na ang schema dito para kumpleto, pero
-- ang UI/business logic ay gagawin pagkatapos ma-approve ang core.
-- ════════════════════════════════════════════════════════════════════

-- Reseller Package offers (gawa ng Admin).
create table if not exists public.packages (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  image_path       text,
  price            numeric(12,2) not null default 0,
  -- Fixed commission % bawat tier.
  commission_city_pct       numeric(5,2) not null default 0,
  commission_provincial_pct numeric(5,2) not null default 0,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- Laman ng package (products + quantities).
create table if not exists public.package_items (
  id         uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity   integer not null default 1
);
create index if not exists idx_package_items_package on public.package_items(package_id);

-- Orders (dropship, binebenta ng City Distributor kahit cross-area).
create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  package_id          uuid references public.packages(id) on delete set null,
  -- Sino ang nag-market/nagbenta (City Distributor).
  city_distributor_id uuid not null references public.users(id) on delete restrict,
  -- Snapshot ng parent provincial sa panahon ng order (para sa commission).
  provincial_id       uuid references public.users(id) on delete set null,
  buyer_name          text not null,
  buyer_contact       text,
  buyer_address       text,
  amount              numeric(12,2) not null default 0,
  -- Proof of payment (PRIVATE bucket — Admin lang nakakakita).
  proof_path          text,
  payment_status      payment_status not null default 'awaiting',
  approved_by         uuid references public.users(id) on delete set null,
  approved_at         timestamptz,
  -- Logistics (SPX manual tracking).
  order_status        order_status not null default 'pending',
  spx_tracking_number text,
  created_at          timestamptz not null default now()
);
create index if not exists idx_orders_city_dist on public.orders(city_distributor_id);
create index if not exists idx_orders_provincial on public.orders(provincial_id);

-- Commissions (auto-computed sa payment approval).
create table if not exists public.commissions (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  -- Kanino ang commission (city o provincial distributor).
  beneficiary_id uuid not null references public.users(id) on delete restrict,
  tier          user_role not null,
  amount        numeric(12,2) not null default 0,
  status        commission_status not null default 'pending',
  -- Xendit disbursement reference (Phase 6).
  xendit_disbursement_id text,
  created_at    timestamptz not null default now(),
  paid_at       timestamptz
);
create index if not exists idx_commissions_beneficiary on public.commissions(beneficiary_id);
create index if not exists idx_commissions_order on public.commissions(order_id);

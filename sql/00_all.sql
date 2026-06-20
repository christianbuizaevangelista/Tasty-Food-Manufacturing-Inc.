-- ════════════════════════════════════════════════════════════════════
-- 00_all.sql — COMBINED setup (schema + RLS + storage) sa TAMANG order.
-- Auto-generated mula sa 01_schema.sql, 02_rls.sql, 03_storage.sql.
-- Gamit: i-paste ang BUONG file na ito sa Supabase SQL Editor → Run.
-- (Para sa PSGC seed, patakbuhin ang `npm run import-psgc` tapos i-paste
--  ang sql/seed_psgc.sql pagkatapos nito.)
-- ════════════════════════════════════════════════════════════════════


-- ╔══════════════════════════════════════════════════════════════════╗
-- ║  SECTION: sql/01_schema.sql
-- ╚══════════════════════════════════════════════════════════════════╝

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


-- ╔══════════════════════════════════════════════════════════════════╗
-- ║  SECTION: sql/02_rls.sql
-- ╚══════════════════════════════════════════════════════════════════╝

-- ════════════════════════════════════════════════════════════════════
-- 02_rls.sql — Row Level Security policies (CRITICAL data isolation)
-- Patakbuhin PAGKATAPOS ng 01_schema.sql.
--
-- Visibility rules:
--   • Admin       → lahat ng data sa buong bansa
--   • Provincial  → sarili + lahat ng City Distributors (at resellers/orders)
--                   sa ilalim ng kanilang probinsya
--   • City        → sarili lang
-- ════════════════════════════════════════════════════════════════════

-- ── Helper functions (SECURITY DEFINER para iwas infinite recursion) ──
-- Dahil SECURITY DEFINER, lumalampas sila sa RLS ng users table kaya
-- hindi mage-recurse kapag ginamit sa loob ng users policies.

create or replace function public.my_role()
returns user_role
language sql stable security definer set search_path = public as $$
  select role from public.users where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.users where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_province()
returns text
language sql stable security definer set search_path = public as $$
  select province_code from public.users where id = auth.uid();
$$;

create or replace function public.my_city()
returns text
language sql stable security definer set search_path = public as $$
  select city_code from public.users where id = auth.uid();
$$;


-- ── Enable RLS sa lahat ng tables ────────────────────────────────────
alter table public.provinces      enable row level security;
alter table public.cities         enable row level security;
alter table public.barangays      enable row level security;
alter table public.users          enable row level security;
alter table public.resellers      enable row level security;
alter table public.sub_resellers  enable row level security;
alter table public.products       enable row level security;
alter table public.packages       enable row level security;
alter table public.package_items  enable row level security;
alter table public.orders         enable row level security;
alter table public.commissions    enable row level security;


-- ── PSGC reference data: readable ng lahat ng naka-login ──────────────
drop policy if exists psgc_read_provinces on public.provinces;
create policy psgc_read_provinces on public.provinces
  for select to authenticated using (true);

drop policy if exists psgc_read_cities on public.cities;
create policy psgc_read_cities on public.cities
  for select to authenticated using (true);

drop policy if exists psgc_read_barangays on public.barangays;
create policy psgc_read_barangays on public.barangays
  for select to authenticated using (true);
-- (Sulat sa PSGC: service role lang, na lumalampas sa RLS.)


-- ── USERS ────────────────────────────────────────────────────────────
-- SELECT: admin lahat; sarili; provincial nakikita ang mga city sa ilalim nila.
drop policy if exists users_select on public.users;
create policy users_select on public.users
  for select to authenticated using (
    public.is_admin()
    or id = auth.uid()
    or (public.my_role() = 'provincial' and parent_id = auth.uid())
  );

-- INSERT/UPDATE/DELETE: admin lang (sa pamamagitan ng UI policy).
-- Tandaan: ginagawa rin ang user creation sa API route gamit ang service
-- role key na LUMALAMPAS sa RLS, kaya ito ay dagdag na proteksyon.
drop policy if exists users_admin_write on public.users;
create policy users_admin_write on public.users
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());


-- ── RESELLERS ────────────────────────────────────────────────────────
-- SELECT: admin lahat; provincial = resellers sa kanilang probinsya;
--         city = resellers na sila ang nag-encode.
drop policy if exists resellers_select on public.resellers;
create policy resellers_select on public.resellers
  for select to authenticated using (
    public.is_admin()
    or city_distributor_id = auth.uid()
    or (public.my_role() = 'provincial' and province_code = public.my_province())
  );

-- INSERT: City Distributor para sa sarili niyang teritoryo (o admin).
drop policy if exists resellers_insert on public.resellers;
create policy resellers_insert on public.resellers
  for insert to authenticated with check (
    public.is_admin()
    or (public.my_role() = 'city' and city_distributor_id = auth.uid())
  );

-- UPDATE/DELETE: ang nag-encode na City Distributor o admin.
drop policy if exists resellers_modify on public.resellers;
create policy resellers_modify on public.resellers
  for update to authenticated
  using (public.is_admin() or city_distributor_id = auth.uid())
  with check (public.is_admin() or city_distributor_id = auth.uid());

drop policy if exists resellers_delete on public.resellers;
create policy resellers_delete on public.resellers
  for delete to authenticated
  using (public.is_admin() or city_distributor_id = auth.uid());


-- ── SUB-RESELLERS (sumusunod sa visibility ng parent reseller) ───────
drop policy if exists sub_resellers_select on public.sub_resellers;
create policy sub_resellers_select on public.sub_resellers
  for select to authenticated using (
    exists (
      select 1 from public.resellers r
      where r.id = reseller_id
        and (
          public.is_admin()
          or r.city_distributor_id = auth.uid()
          or (public.my_role() = 'provincial' and r.province_code = public.my_province())
        )
    )
  );

drop policy if exists sub_resellers_write on public.sub_resellers;
create policy sub_resellers_write on public.sub_resellers
  for all to authenticated
  using (
    exists (
      select 1 from public.resellers r
      where r.id = reseller_id
        and (public.is_admin() or r.city_distributor_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.resellers r
      where r.id = reseller_id
        and (public.is_admin() or r.city_distributor_id = auth.uid())
    )
  );


-- ── PRODUCTS ─────────────────────────────────────────────────────────
-- SELECT sa base table: ADMIN LANG. Ang mga distributor ay dumadaan sa
-- `public.catalog` view (sa baba) na nagtatago ng ibang tier na presyo.
drop policy if exists products_admin_select on public.products;
create policy products_admin_select on public.products
  for select to authenticated using (public.is_admin());

-- INSERT/UPDATE/DELETE: admin lang (locked pricing).
drop policy if exists products_admin_write on public.products;
create policy products_admin_write on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Catalog view para sa mga distributor: ipinapakita LANG ang applicable
-- na presyo (`my_price`) + SRP. SECURITY DEFINER para mabasa ang products
-- kahit naka-restrict ang base-table SELECT sa admin.
create or replace view public.catalog
with (security_invoker = false) as
  select
    p.id,
    p.name,
    p.variant,
    p.sku,
    p.description,
    p.image_path,
    p.stock_quantity,
    p.srp,
    case public.my_role()
      when 'provincial' then p.price_provincial
      when 'city'       then p.price_city
      else null
    end as my_price,
    public.my_role() as my_tier
  from public.products p
  where p.is_active = true;

grant select on public.catalog to authenticated;


-- ── PACKAGES & PACKAGE ITEMS ─────────────────────────────────────────
-- Readable ng lahat ng distributor (pwedeng i-market kahit cross-area).
drop policy if exists packages_select on public.packages;
create policy packages_select on public.packages
  for select to authenticated using (public.is_admin() or is_active = true);

drop policy if exists packages_admin_write on public.packages;
create policy packages_admin_write on public.packages
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists package_items_select on public.package_items;
create policy package_items_select on public.package_items
  for select to authenticated using (true);

drop policy if exists package_items_admin_write on public.package_items;
create policy package_items_admin_write on public.package_items
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());


-- ── ORDERS ───────────────────────────────────────────────────────────
-- SELECT: admin lahat; city = sariling orders; provincial = orders ng
--         kanilang mga city distributor (parent_id match via provincial_id).
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders
  for select to authenticated using (
    public.is_admin()
    or city_distributor_id = auth.uid()
    or (public.my_role() = 'provincial' and provincial_id = auth.uid())
  );

-- INSERT: City Distributor para sa sarili (o admin).
drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders
  for insert to authenticated with check (
    public.is_admin()
    or (public.my_role() = 'city' and city_distributor_id = auth.uid())
  );

-- UPDATE: admin (approval, tracking) o ang may-ari na city distributor.
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders
  for update to authenticated
  using (public.is_admin() or city_distributor_id = auth.uid())
  with check (public.is_admin() or city_distributor_id = auth.uid());


-- ── COMMISSIONS ──────────────────────────────────────────────────────
-- SELECT: admin lahat; ang beneficiary nakikita ang sarili niyang commission.
drop policy if exists commissions_select on public.commissions;
create policy commissions_select on public.commissions
  for select to authenticated using (
    public.is_admin() or beneficiary_id = auth.uid()
  );

-- WRITE: admin lang (auto-computed/server-side).
drop policy if exists commissions_admin_write on public.commissions;
create policy commissions_admin_write on public.commissions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());


-- ╔══════════════════════════════════════════════════════════════════╗
-- ║  SECTION: sql/03_storage.sql
-- ╚══════════════════════════════════════════════════════════════════╝

-- ════════════════════════════════════════════════════════════════════
-- 03_storage.sql — Storage buckets + access policies
-- Patakbuhin sa Supabase SQL Editor pagkatapos ng 02_rls.sql.
--
-- Dalawang bucket:
--   • product-images  → PUBLIC (nakikita ng lahat ang catalog images)
--   • payment-proofs  → PRIVATE (Admin LANG ang nakakakita; Phase 6)
-- ════════════════════════════════════════════════════════════════════

-- Gumawa ng buckets (idempotent).
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;


-- ── product-images: public read, admin write ─────────────────────────
drop policy if exists "product images public read" on storage.objects;
create policy "product images public read" on storage.objects
  for select to public
  using (bucket_id = 'product-images');

drop policy if exists "product images admin write" on storage.objects;
create policy "product images admin write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin update" on storage.objects;
create policy "product images admin update" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product images admin delete" on storage.objects;
create policy "product images admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());


-- ── payment-proofs: PRIVATE — upload ng city distributor, read ng admin ──
-- Ang City Distributor ay pwedeng mag-upload ng proof; Admin LANG ang
-- makakabasa (para sa manual approval). Phase 6 ito.
drop policy if exists "payment proofs city upload" on storage.objects;
create policy "payment proofs city upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (public.my_role() = 'city' or public.is_admin())
  );

drop policy if exists "payment proofs admin read" on storage.objects;
create policy "payment proofs admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin());

drop policy if exists "payment proofs admin delete" on storage.objects;
create policy "payment proofs admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin());


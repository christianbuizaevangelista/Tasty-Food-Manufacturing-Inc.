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

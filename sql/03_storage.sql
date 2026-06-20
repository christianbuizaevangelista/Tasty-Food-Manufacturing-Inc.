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

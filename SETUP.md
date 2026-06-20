# Setup — Ikonekta ang app sa Supabase (Dashboard route)

Hakbang-hakbang para gumana ang Tasty Distribution System gamit lang ang
**Supabase Dashboard** (walang CLI o network egress na kailangan baguhin).

---

## 1) Gumawa ng Supabase project

1. Pumunta sa <https://supabase.com/dashboard> → **New project**.
2. Pumili ng region malapit sa PH (hal. **Southeast Asia / Singapore**).
3. Itago ang **Database password** na ilalagay mo — kakailanganin kung
   gagamit ng `psql` o connection string sa hinaharap.

---

## 2) Patakbuhin ang schema (isang paste lang)

1. Sa project mo: **SQL Editor → New query**.
2. Buksan ang **[`sql/00_all.sql`](sql/00_all.sql)** sa repo na ito.
3. Kopyahin ang **buong** nilalaman → i-paste sa SQL Editor → **Run**.

> Ang `00_all.sql` ay pinagsama na ng `01_schema.sql` + `02_rls.sql` +
> `03_storage.sql` sa **tamang order**. Kung mas gusto mong hiwa-hiwalay,
> patakbuhin sila isa-isa sa parehong pagkakasunod.

Dapat lumabas: mga table (`users`, `provinces`/PSGC, `products`, `packages`,
`package_items`, `orders`, `commissions`), RLS policies, at storage buckets
(`product-images` = public, `payment-proofs` = private).

---

## 3) Kunin ang API keys → ilagay sa env

Sa Supabase: **Project Settings → API**. Kopyahin:

| Supabase field | Env var |
| --- | --- |
| Project URL | `NEXT_PUBLIC_SUPABASE_URL` |
| `anon` `public` key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| `service_role` `secret` key | `SUPABASE_SERVICE_ROLE_KEY` |

**Local:**
```bash
cp .env.local.example .env.local
# i-edit ang .env.local at ilagay ang 3 values sa itaas
```

**Vercel (kung naka-deploy):** Project → Settings → Environment Variables →
idagdag ang parehong 3 (+ ang `ADMIN_*` at `XENDIT_*` kung kailangan).

> ⚠️ `SUPABASE_SERVICE_ROLE_KEY` ay **server-side lang** — huwag i-expose sa
> browser at huwag i-commit.

---

## 4) I-seed ang PSGC (provinces/cities/barangays)

Sa iyong makina (kailangan ng internet para sa PSGC dataset):
```bash
npm install
npm run import-psgc        # bubuo ng sql/seed_psgc.sql
```
Tapos: i-paste ang nilalaman ng **`sql/seed_psgc.sql`** sa Supabase SQL
Editor → **Run**.

---

## 5) Gumawa ng unang admin (walang public sign-up)

Tiyakin na nasa `.env.local` ang `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`,
saka:
```bash
npm run bootstrap-admin
```
Gumagamit ito ng `SUPABASE_SERVICE_ROLE_KEY` para gumawa ng auth user +
record sa `users` table na may role na `admin`.

---

## 6) Patakbuhin ang app

```bash
npm run dev      # http://localhost:3000
```
Mag-login gamit ang `ADMIN_EMAIL` / `ADMIN_PASSWORD`. Mula doon: gumawa ng
distributors, products, packages, atbp.

---

## Checklist

- [ ] Supabase project nagawa
- [ ] `sql/00_all.sql` na-run (schema + RLS + storage)
- [ ] `.env.local` may 3 Supabase keys
- [ ] `sql/seed_psgc.sql` na-run
- [ ] `npm run bootstrap-admin` tagumpay
- [ ] `npm run dev` → nakapag-login bilang admin

> **Storage bug-out check:** kung mabibigo ang upload ng larawan/proof,
> tiyakin na na-run ang storage section ng `00_all.sql` (buckets
> `product-images` at `payment-proofs` + policies).

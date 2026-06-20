# 🥜 Tasty Distribution System

Multi-level distribution management web app para sa **Tasty Food Manufacturing Inc.** — pamamahala ng peanut butter distribution network sa buong Pilipinas.

Built with **Next.js 14 (App Router, TypeScript)**, **Tailwind CSS**, at **Supabase** (Postgres + Auth + Storage). Filipino/Taglish ang UI.

---

## 📐 Network structure

```
Ako (Manufacturer / Principal Admin)
  └── Provincial Distributor      ← may login
        └── City Distributor      ← may login
              └── Reseller         ← WALANG login (in-eencode ng City)
                    └── Sub-Reseller ← WALANG login
```

- **May system login**: `admin`, `provincial`, `city` lang.
- **Walang login**: Reseller at Sub-Reseller — naka-record lang sa sistema.
- **Isang active Reseller kada barangay** (enforced ng unique constraint).

## 🔒 Data visibility (Row Level Security)

Ipinapatupad sa **database level** gamit ang Postgres RLS — hindi lang sa UI:

| Role | Nakikita |
| --- | --- |
| **Admin** | LAHAT ng data sa buong bansa |
| **Provincial** | Sarili + mga City Distributor (at resellers/orders) sa kanilang probinsya |
| **City** | Sarili lang |

Kahit direktang API call, hindi makikita ng City Distributor ang data ng ibang
city o probinsya.

---

## 🚀 Setup (step-by-step)

### 1. Gumawa ng Supabase project
1. Pumunta sa [supabase.com](https://supabase.com) → **New Project**.
2. Kunin sa **Settings → API**: Project URL, `anon` key, at `service_role` key.

### 2. I-configure ang environment
```bash
cp .env.local.example .env.local
```
Punan ang `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...     # ⚠️ server-side lang, huwag i-expose
ADMIN_EMAIL=admin@tastyfood.ph
ADMIN_PASSWORD=<matibay na password>
ADMIN_NAME=Principal Admin
```

### 3. I-install ang dependencies
```bash
npm install
```

### 4. Patakbuhin ang SQL (Supabase SQL Editor, ayon sa pagkakasunod)
1. `sql/01_schema.sql` — mga table at enums
2. `sql/02_rls.sql` — RLS policies + helper functions + `catalog` view
3. `sql/03_storage.sql` — storage buckets (`product-images` public, `payment-proofs` private) + policies

### 5. I-import ang PSGC (provinces → cities → barangays)
```bash
npm run import-psgc            # bubuo ng sql/seed_psgc.sql
```
Pagkatapos, i-paste ang nilalaman ng `sql/seed_psgc.sql` sa Supabase SQL Editor.

> **Mabilisang opsyon:** `npm run import-psgc -- --push` — direktang i-i-insert
> sa Supabase gamit ang service-role key (bukod pa sa pagbuo ng SQL file).

### 6. Gumawa ng unang admin
```bash
npm run bootstrap-admin
```
Gumagamit ng `ADMIN_EMAIL` / `ADMIN_PASSWORD` mula sa `.env.local`.

### 7. Patakbuhin ang app
```bash
npm run dev
```
Buksan ang [http://localhost:3000](http://localhost:3000) at mag-login bilang admin.

---

## 📁 Project structure

```
src/
  app/
    login/                  # login page
    dashboard/
      page.tsx              # role-aware stats
      users/                # Add User + listahan (admin)
      products/             # catalog + Add Product (admin)
      network|packages|orders|commissions/   # "coming soon" (Phase 6)
    api/
      users/create/         # gumagawa ng auth user + record (rollback)
      auth/signout/
  components/               # Sidebar, AddUserForm, AddProductForm, ...
  lib/
    supabase/               # client / server / admin / middleware clients
    services/xendit.ts      # STUB ng disbursement (Phase 6)
    auth.ts, types.ts
sql/                        # schema, RLS, storage, (generated) seed_psgc
scripts/                    # import-psgc, bootstrap-admin
middleware.ts               # session refresh + route protection
```

---

## ✅ Ano ang testable ngayon (Phases 1–5)

1. **Login / logout** at route protection (subukang pumunta sa `/dashboard` na
   hindi naka-login → ire-redirect sa `/login`).
2. **Role-aware dashboard** — iba ang stats at sidebar items bawat role.
3. **Add User** (admin) — cascading Province → City dropdowns, parent provincial
   para sa city, payout fields; gumagawa ng auth + record nang may rollback.
4. **Users list** (admin).
5. **Products + Add Product** (admin) — image upload, locked pricing; nakikita
   ng distributor ang sarili nilang tier price + SRP lang (via `catalog` view).

### Paano i-verify ang RLS (mahalaga)
- Gumawa ng dalawang City Distributor sa magkaibang city/probinsya.
- Mag-login bilang isa, subukang basahin ang data ng isa pa — dapat walang
  lalabas (kahit sa direct Supabase API call gamit ang anon key).

---

## 📦 Phase 6 — Packages, Orders, Commissions (GAWA NA)

- **Reseller Packages** — Admin creates offers (name, image, price, contents =
  products + quantities, fixed commission % para sa City at Provincial). City
  Distributor pwedeng mag-market kahit cross-area.
- **Orders (dropship)** — City Distributor bumubuo ng order, nag-u-upload ng
  **proof of payment sa PRIVATE bucket**; Admin lang ang nakakakita (signed URL)
  at **manual na nag-a-approve**. SPX (Shopee Xpress) manual tracking-number entry
  + status flow (pending → packed → shipped → delivered) + external track link.
- **Commissions** — **Auto-computed sa payment approval** para sa marketing City
  Distributor at parent Provincial (fixed %). Payout via **Xendit Disbursement
  API**, naka-isolate sa `src/lib/services/xendit.ts` (STUB muna — palitan ng
  tunay na API call kapag handa na). Status: pending → processing → paid/failed.

### API routes (server-side, role-verified)
```
POST /api/users/create          # admin: gumawa ng distributor (rollback)
POST /api/orders/create         # city: bumuo ng order (server sets provincial_id)
POST /api/orders/approve        # admin: approve + auto-compute commissions
POST /api/orders/reject         # admin: reject payment
POST /api/orders/tracking       # admin: SPX tracking + status
POST /api/commissions/disburse  # admin: Xendit disbursement (stub)
```

> **Logistics:** SPX (Shopee Xpress) ang courier — walang public API, kaya manual
> tracking-number entry ng Admin + simpleng status flow + external track link.

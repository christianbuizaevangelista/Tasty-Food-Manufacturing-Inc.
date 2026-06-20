#!/usr/bin/env node
/**
 * bootstrap-admin.mjs
 * ────────────────────────────────────────────────────────────────────
 * Gumagawa ng UNANG admin account (auth user + users-table record).
 * Walang public sign-up, kaya ito ang paraan para magkaroon ng unang
 * login. Gumagamit ng SERVICE ROLE KEY.
 *
 * Babasahin ang mga env vars (galing .env.local):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *   ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME
 *
 * Gamit:
 *   node scripts/bootstrap-admin.mjs
 * ────────────────────────────────────────────────────────────────────
 */

import "dotenv/config";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
const fullName = process.env.ADMIN_NAME || "Principal Admin";

if (!url || !serviceKey) {
  console.error(
    "❌ Kailangan ng NEXT_PUBLIC_SUPABASE_URL at SUPABASE_SERVICE_ROLE_KEY sa .env.local",
  );
  process.exit(1);
}
if (!email || !password) {
  console.error("❌ Kailangan ng ADMIN_EMAIL at ADMIN_PASSWORD sa .env.local");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false },
});

async function main() {
  console.log(`👤 Ginagawa ang admin account para sa: ${email}`);

  // 1) Gumawa ng auth user (auto-confirmed para makapag-login agad).
  const { data: created, error: authError } =
    await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role: "admin" },
    });

  if (authError) {
    console.error("❌ Nabigo ang paggawa ng auth user:", authError.message);
    process.exit(1);
  }

  const userId = created.user.id;
  console.log(`   ✓ Auth user nagawa (id: ${userId})`);

  // 2) Gumawa ng users-table record. Kung mabigo, i-rollback ang auth user.
  const { error: profileError } = await supabase.from("users").insert({
    id: userId,
    role: "admin",
    full_name: fullName,
    email,
    is_active: true,
  });

  if (profileError) {
    console.error("❌ Nabigo ang users record:", profileError.message);
    console.error("   ↩️  Iro-rollback ang auth user...");
    await supabase.auth.admin.deleteUser(userId);
    process.exit(1);
  }

  console.log("✅ Tagumpay! Pwede ka nang mag-login bilang admin.");
  console.log(`   Email:    ${email}`);
  console.log("   Password: (galing sa ADMIN_PASSWORD)");
}

main().catch((err) => {
  console.error("❌ Hindi inaasahang error:", err.message);
  process.exit(1);
});

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/lib/types";

// Gumagawa ng bagong distributor account: auth user + users-table record
// nang SABAY, na may rollback kung mabigo ang alinman.
//
// IMPORTANTE: Tini-verify muna na ADMIN ang tumatawag (server-side check)
// bago gamitin ang service-role key.
export async function POST(request: Request) {
  // 1) I-verify na admin ang kasalukuyang naka-login.
  const supabase = createClient();
  const {
    data: { user: caller },
  } = await supabase.auth.getUser();

  if (!caller) {
    return NextResponse.json({ error: "Hindi naka-login." }, { status: 401 });
  }

  const { data: callerProfile } = await supabase
    .from("users")
    .select("role")
    .eq("id", caller.id)
    .single();

  if (callerProfile?.role !== "admin") {
    return NextResponse.json(
      { error: "Admin lang ang pwedeng gumawa ng account." },
      { status: 403 },
    );
  }

  // 2) Parse + validate ng input.
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid na request." }, { status: 400 });
  }

  const {
    full_name,
    contact_number,
    email,
    password,
    role,
    province_code,
    city_code,
    parent_id,
    gcash_number,
    bank_name,
    bank_account_name,
    bank_account_number,
  } = body as Record<string, string>;

  const typedRole = role as UserRole;

  if (!full_name || !email || !password || !role) {
    return NextResponse.json(
      { error: "Kulang ang pangalan, email, password, o role." },
      { status: 400 },
    );
  }
  if (typedRole !== "provincial" && typedRole !== "city") {
    return NextResponse.json(
      { error: "Provincial o City lang ang pwedeng gawin dito." },
      { status: 400 },
    );
  }
  if (!province_code) {
    return NextResponse.json(
      { error: "Kailangan ng probinsya." },
      { status: 400 },
    );
  }
  if (typedRole === "city" && (!city_code || !parent_id)) {
    return NextResponse.json(
      { error: "Para sa City Distributor, kailangan ng city at parent provincial." },
      { status: 400 },
    );
  }

  // 3) Gumawa ng auth user gamit ang service-role key.
  const admin = createAdminClient();
  const { data: created, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true, // auto-confirm para makapag-login agad gamit ang temp password
    user_metadata: { full_name, role: typedRole },
  });

  if (authError || !created.user) {
    return NextResponse.json(
      { error: `Nabigo ang auth user: ${authError?.message ?? "unknown"}` },
      { status: 400 },
    );
  }

  const newId = created.user.id;

  // 4) Gumawa ng users-table record. Kung mabigo → ROLLBACK ang auth user.
  const { error: profileError } = await admin.from("users").insert({
    id: newId,
    role: typedRole,
    full_name,
    contact_number: contact_number || null,
    email,
    province_code: province_code || null,
    city_code: typedRole === "city" ? city_code : null,
    parent_id: typedRole === "city" ? parent_id : null,
    gcash_number: gcash_number || null,
    bank_name: bank_name || null,
    bank_account_name: bank_account_name || null,
    bank_account_number: bank_account_number || null,
    is_active: true,
  });

  if (profileError) {
    // Rollback: burahin ang auth user para hindi maiwang orphaned.
    await admin.auth.admin.deleteUser(newId);
    return NextResponse.json(
      { error: `Nabigo ang profile (na-rollback): ${profileError.message}` },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, id: newId });
}

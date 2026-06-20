import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// City Distributor lang ang pwedeng bumuo ng order. Ang provincial_id ay
// kinukuha SERVER-SIDE mula sa parent ng caller (hindi tiwala sa client).
export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user: caller },
  } = await supabase.auth.getUser();

  if (!caller) {
    return NextResponse.json({ error: "Hindi naka-login." }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role, parent_id")
    .eq("id", caller.id)
    .single();

  if (profile?.role !== "city") {
    return NextResponse.json(
      { error: "City Distributor lang ang pwedeng bumuo ng order." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid na request." }, { status: 400 });
  }

  const { package_id, buyer_name, buyer_contact, buyer_address, amount, proof_path } =
    body as Record<string, string>;

  if (!buyer_name || !amount) {
    return NextResponse.json(
      { error: "Kulang ang pangalan ng buyer o halaga." },
      { status: 400 },
    );
  }

  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      package_id: package_id || null,
      city_distributor_id: caller.id,
      provincial_id: profile.parent_id, // server-side: parent ng city
      buyer_name,
      buyer_contact: buyer_contact || null,
      buyer_address: buyer_address || null,
      amount: Number(amount),
      proof_path: proof_path || null,
      payment_status: "awaiting",
      order_status: "pending",
    })
    .select("id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true, id: order.id });
}

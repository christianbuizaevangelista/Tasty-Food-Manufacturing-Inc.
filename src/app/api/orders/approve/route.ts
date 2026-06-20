import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Admin lang: ina-aprubahan ang proof of payment at AWTOMATIKONG kinukwenta
// ang commission ng marketing City Distributor at ng parent Provincial.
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
    .select("role")
    .eq("id", caller.id)
    .single();
  if (profile?.role !== "admin") {
    return NextResponse.json(
      { error: "Admin lang ang pwedeng mag-approve." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const orderId = body?.order_id as string | undefined;
  if (!orderId) {
    return NextResponse.json({ error: "Kulang ang order_id." }, { status: 400 });
  }

  // Kunin ang order + commission % ng package.
  const { data: order, error: orderErr } = await supabase
    .from("orders")
    .select(
      `id, amount, payment_status, city_distributor_id, provincial_id,
       package:packages(commission_city_pct, commission_provincial_pct)`,
    )
    .eq("id", orderId)
    .single();

  if (orderErr || !order) {
    return NextResponse.json({ error: "Hindi mahanap ang order." }, { status: 404 });
  }
  if (order.payment_status === "approved") {
    return NextResponse.json(
      { error: "Na-approve na ang order na ito." },
      { status: 409 },
    );
  }

  const pkg: any = Array.isArray(order.package) ? order.package[0] : order.package;
  const cityPct = Number(pkg?.commission_city_pct ?? 0);
  const provPct = Number(pkg?.commission_provincial_pct ?? 0);

  // Buuin ang commission rows.
  const commissions: any[] = [];
  if (order.city_distributor_id && cityPct > 0) {
    commissions.push({
      order_id: order.id,
      beneficiary_id: order.city_distributor_id,
      tier: "city",
      amount: Math.round(order.amount * cityPct) / 100,
      status: "pending",
    });
  }
  if (order.provincial_id && provPct > 0) {
    commissions.push({
      order_id: order.id,
      beneficiary_id: order.provincial_id,
      tier: "provincial",
      amount: Math.round(order.amount * provPct) / 100,
      status: "pending",
    });
  }

  if (commissions.length > 0) {
    const { error: commErr } = await supabase.from("commissions").insert(commissions);
    if (commErr) {
      return NextResponse.json(
        { error: `Commission insert: ${commErr.message}` },
        { status: 400 },
      );
    }
  }

  // I-update ang order (approved). Ang order_status ay nananatiling 'pending'
  // hanggang i-pack/ship ng admin (manual SPX tracking).
  const { error: updErr } = await supabase
    .from("orders")
    .update({
      payment_status: "approved",
      approved_by: caller.id,
      approved_at: new Date().toISOString(),
    })
    .eq("id", order.id);

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 400 });
  }

  return NextResponse.json({ ok: true });
}

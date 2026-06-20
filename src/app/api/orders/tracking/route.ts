import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/types";

const VALID_STATUSES: OrderStatus[] = ["pending", "packed", "shipped", "delivered"];

// Admin lang: i-update ang SPX tracking number at logistics status.
// (SPX = Shopee Xpress, walang public API kaya manual ang entry.)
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
      { error: "Admin lang ang pwedeng mag-update ng tracking." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const orderId = body?.order_id as string | undefined;
  const tracking = body?.spx_tracking_number as string | undefined;
  const status = body?.order_status as OrderStatus | undefined;

  if (!orderId) {
    return NextResponse.json({ error: "Kulang ang order_id." }, { status: 400 });
  }
  if (status && !VALID_STATUSES.includes(status)) {
    return NextResponse.json({ error: "Invalid na status." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (tracking !== undefined) patch.spx_tracking_number = tracking || null;
  if (status) patch.order_status = status;

  const { error } = await supabase.from("orders").update(patch).eq("id", orderId);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

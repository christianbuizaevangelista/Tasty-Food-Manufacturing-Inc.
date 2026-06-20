import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Admin lang: ire-reject ang proof of payment ng isang order.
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
      { error: "Admin lang ang pwedeng mag-reject." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const orderId = body?.order_id as string | undefined;
  if (!orderId) {
    return NextResponse.json({ error: "Kulang ang order_id." }, { status: 400 });
  }

  const { error } = await supabase
    .from("orders")
    .update({ payment_status: "rejected" })
    .eq("id", orderId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

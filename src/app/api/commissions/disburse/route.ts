import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { disburse } from "@/lib/services/xendit";

// Admin lang: nag-i-initiate ng commission payout via Xendit (STUB muna).
// Mina-mark ang commission base sa resulta (processing/paid/failed).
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
      { error: "Admin lang ang pwedeng mag-disburse." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const commissionId = body?.commission_id as string | undefined;
  if (!commissionId) {
    return NextResponse.json({ error: "Kulang ang commission_id." }, { status: 400 });
  }

  // Kunin ang commission + payout details ng beneficiary.
  const { data: comm, error: commErr } = await supabase
    .from("commissions")
    .select(
      `id, amount, status,
       beneficiary:beneficiary_id(full_name, gcash_number, bank_name, bank_account_name, bank_account_number)`,
    )
    .eq("id", commissionId)
    .single();

  if (commErr || !comm) {
    return NextResponse.json({ error: "Hindi mahanap ang commission." }, { status: 404 });
  }
  if (comm.status === "paid" || comm.status === "processing") {
    return NextResponse.json(
      { error: "Nasa proseso na o bayad na ang commission na ito." },
      { status: 409 },
    );
  }

  const ben: any = Array.isArray(comm.beneficiary)
    ? comm.beneficiary[0]
    : comm.beneficiary;

  // Piliin ang channel: GCash kung meron, kung hindi bank.
  const useGcash = Boolean(ben?.gcash_number);
  if (!useGcash && !ben?.bank_account_number) {
    return NextResponse.json(
      { error: "Walang payout details (GCash o bank) ang beneficiary." },
      { status: 400 },
    );
  }

  // I-mark muna na 'processing' bago tumawag.
  await supabase
    .from("commissions")
    .update({ status: "processing" })
    .eq("id", comm.id);

  try {
    const result = await disburse({
      externalId: comm.id,
      amount: comm.amount,
      channel: useGcash ? "GCASH" : "BANK",
      accountName: useGcash
        ? ben.full_name
        : ben.bank_account_name ?? ben.full_name,
      accountNumber: useGcash ? ben.gcash_number : ben.bank_account_number,
      description: `Commission payout ${comm.id}`,
    });

    await supabase
      .from("commissions")
      .update({
        status: result.status,
        xendit_disbursement_id: result.disbursementId,
        paid_at: result.status === "paid" ? new Date().toISOString() : null,
      })
      .eq("id", comm.id);

    return NextResponse.json({ ok: true, status: result.status });
  } catch (err: any) {
    // Nabigo — i-mark na 'failed'.
    await supabase
      .from("commissions")
      .update({ status: "failed" })
      .eq("id", comm.id);
    return NextResponse.json(
      { error: `Disbursement failed: ${err.message}` },
      { status: 502 },
    );
  }
}

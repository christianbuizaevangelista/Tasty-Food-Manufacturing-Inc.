// ════════════════════════════════════════════════════════════════════
// xendit.ts — STUB ng Xendit Disbursement service (Phase 6)
//
// Naka-isolate ang lahat ng Xendit calls dito para madaling i-wire later.
// Sa ngayon, hindi pa ito tumatawag sa tunay na API — nire-return lang
// ang isang simulated na disbursement reference. Palitan ang loob ng
// `disburse()` ng tunay na Xendit Disbursement API call kapag handa na.
//
// Docs: https://developer.xendit.co/api-reference/#create-disbursement
// ════════════════════════════════════════════════════════════════════

import type { CommissionStatus } from "@/lib/types";

export interface DisbursementRequest {
  // Internal reference (hal. commission id) para sa idempotency.
  externalId: string;
  amount: number;
  // Channel: GCash, bank, atbp. (mapa-map sa Xendit channel codes mamaya).
  channel: "GCASH" | "BANK";
  accountName: string;
  accountNumber: string;
  description?: string;
}

export interface DisbursementResult {
  disbursementId: string;
  status: CommissionStatus;
}

const isConfigured = Boolean(process.env.XENDIT_SECRET_KEY);

/**
 * Nag-i-initiate ng disbursement. STUB MUNA.
 * Kapag walang XENDIT_SECRET_KEY, magre-return ng simulated 'processing'.
 */
export async function disburse(
  req: DisbursementRequest,
): Promise<DisbursementResult> {
  if (!isConfigured) {
    // Stub mode — walang tunay na API call.
    console.warn(
      `[xendit:stub] Sisimulan ang disbursement para sa ${req.externalId} (₱${req.amount}). Walang XENDIT_SECRET_KEY — simulated lang.`,
    );
    return {
      disbursementId: `stub_${req.externalId}_${Date.now()}`,
      status: "processing",
    };
  }

  // TODO (Phase 6): Tunay na Xendit Disbursement API call dito.
  // const res = await fetch("https://api.xendit.co/disbursements", { ... });
  throw new Error(
    "Hindi pa naka-wire ang tunay na Xendit integration. Tanggalin ang stub guard kapag handa na.",
  );
}

/**
 * Pag-verify ng webhook callback token mula sa Xendit (Phase 6).
 */
export function verifyCallbackToken(token: string | null): boolean {
  const expected = process.env.XENDIT_DISBURSEMENT_CALLBACK_TOKEN;
  return Boolean(expected) && token === expected;
}

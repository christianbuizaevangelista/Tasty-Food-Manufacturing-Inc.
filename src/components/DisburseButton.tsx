"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Admin button para i-initiate ang Xendit disbursement ng isang commission.
export default function DisburseButton({
  commissionId,
  status,
}: {
  commissionId: string;
  status: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pwede lang i-disburse kung pending o failed (retry).
  const canDisburse = status === "pending" || status === "failed";
  if (!canDisburse) return null;

  async function disburse() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/commissions/disburse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ commission_id: commissionId }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Failed");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-right">
      <button onClick={disburse} disabled={busy} className="btn-primary text-xs">
        {busy ? "..." : status === "failed" ? "I-retry" : "I-disburse"}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

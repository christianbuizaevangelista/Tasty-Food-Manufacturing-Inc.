"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@/lib/types";

// Mga admin action sa isang order: approve/reject ng payment, at SPX tracking.
export default function OrderAdminActions({
  orderId,
  paymentStatus,
  orderStatus,
  trackingNumber,
}: {
  orderId: string;
  paymentStatus: string;
  orderStatus: OrderStatus;
  trackingNumber: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(trackingNumber ?? "");
  const [status, setStatus] = useState<OrderStatus>(orderStatus);

  async function call(url: string, payload: object) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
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
    <div className="space-y-3">
      {paymentStatus === "awaiting" && (
        <div className="flex gap-2">
          <button
            disabled={busy}
            onClick={() => call("/api/orders/approve", { order_id: orderId })}
            className="btn-primary text-xs"
          >
            ✓ Approve Payment
          </button>
          <button
            disabled={busy}
            onClick={() => call("/api/orders/reject", { order_id: orderId })}
            className="btn-secondary text-xs"
          >
            ✗ Reject
          </button>
        </div>
      )}

      {paymentStatus === "approved" && (
        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="form-label text-xs">SPX Tracking #</label>
            <input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              className="form-input w-44 py-1 text-xs"
              placeholder="SPXPH..."
            />
          </div>
          <div>
            <label className="form-label text-xs">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="form-input w-32 py-1 text-xs"
            >
              <option value="pending">Pending</option>
              <option value="packed">Packed</option>
              <option value="shipped">Shipped</option>
              <option value="delivered">Delivered</option>
            </select>
          </div>
          <button
            disabled={busy}
            onClick={() =>
              call("/api/orders/tracking", {
                order_id: orderId,
                spx_tracking_number: tracking,
                order_status: status,
              })
            }
            className="btn-secondary text-xs"
          >
            I-save
          </button>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

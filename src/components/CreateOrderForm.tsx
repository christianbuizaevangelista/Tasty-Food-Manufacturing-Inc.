"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPHP } from "@/lib/format";

export default function CreateOrderForm({
  packageId,
  packageName,
  defaultAmount,
}: {
  packageId: string;
  packageName: string;
  defaultAmount: number;
}) {
  const router = useRouter();
  const supabase = createClient();

  const [proofFile, setProofFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);

    try {
      // 1) I-upload ang proof of payment sa PRIVATE bucket (payment-proofs).
      //    Admin lang ang makakakita nito.
      let proofPath: string | null = null;
      if (proofFile) {
        const ext = proofFile.name.split(".").pop();
        const fileName = `${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("payment-proofs")
          .upload(fileName, proofFile, { upsert: false });
        if (uploadError) throw new Error(`Upload: ${uploadError.message}`);
        proofPath = fileName;
      } else {
        throw new Error("Kailangan ng proof of payment (litrato/screenshot).");
      }

      // 2) I-submit ang order sa API (server ang magse-set ng provincial_id).
      const res = await fetch("/api/orders/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          package_id: packageId,
          buyer_name: form.get("buyer_name"),
          buyer_contact: form.get("buyer_contact"),
          buyer_address: form.get("buyer_address"),
          amount: form.get("amount"),
          proof_path: proofPath,
        }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error ?? "Order failed");

      router.push("/dashboard/orders");
      router.refresh();
    } catch (err: any) {
      setError(err.message ?? "May naganap na error.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="card bg-peanut-50/50">
        <p className="text-sm text-gray-500">Package</p>
        <p className="font-semibold text-peanut-900">{packageName}</p>
      </div>

      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Impormasyon ng Buyer
        </h2>
        <div>
          <label className="form-label">Pangalan ng Buyer *</label>
          <input name="buyer_name" required className="form-input" />
        </div>
        <div>
          <label className="form-label">Contact Number</label>
          <input name="buyer_contact" className="form-input" placeholder="09XX..." />
        </div>
        <div className="sm:col-span-2">
          <label className="form-label">Delivery Address (para sa dropship)</label>
          <textarea name="buyer_address" rows={2} className="form-input" />
        </div>
        <div>
          <label className="form-label">Halagang Binayad (PHP) *</label>
          <input
            name="amount"
            type="number"
            step="0.01"
            min={0}
            required
            defaultValue={defaultAmount}
            className="form-input"
          />
          <p className="mt-1 text-xs text-gray-400">
            Default: presyo ng package ({formatPHP(defaultAmount)})
          </p>
        </div>
      </section>

      <section className="card">
        <h2 className="mb-1 font-semibold text-peanut-900">Proof of Payment *</h2>
        <p className="mb-3 text-xs text-gray-500">
          I-upload ang screenshot/litrato ng GCash o bank transfer. Pribado ito —
          Admin lang ang makakakita. I-aapruba ng Admin bago iproseso.
        </p>
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
          required
          className="text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-peanut-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-peanut-800"
        />
      </section>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Sini-submit..." : "I-submit ang Order"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()}>
          Kanselahin
        </button>
      </div>
    </form>
  );
}

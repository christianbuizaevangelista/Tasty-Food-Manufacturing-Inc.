"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { formatPHP } from "@/lib/format";

type ProductOption = {
  id: string;
  name: string;
  variant: string | null;
};

type LineItem = { product_id: string; quantity: number };

export default function AddPackageForm({
  products,
}: {
  products: ProductOption[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [items, setItems] = useState<LineItem[]>([{ product_id: "", quantity: 1 }]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImageFile(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  function updateItem(idx: number, patch: Partial<LineItem>) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)),
    );
  }
  function addRow() {
    setItems((prev) => [...prev, { product_id: "", quantity: 1 }]);
  }
  function removeRow(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);

    // Validate ng contents.
    const cleanItems = items.filter((it) => it.product_id && it.quantity > 0);
    if (cleanItems.length === 0) {
      setError("Magdagdag ng kahit isang produkto sa package.");
      setSubmitting(false);
      return;
    }

    try {
      let imagePath: string | null = null;
      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const fileName = `packages/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(fileName, imageFile, { upsert: false });
        if (uploadError) throw new Error(`Upload: ${uploadError.message}`);
        imagePath = fileName;
      }

      // 1) Gumawa ng package (RLS = admin lang).
      const { data: pkg, error: pkgError } = await supabase
        .from("packages")
        .insert({
          name: String(form.get("name")),
          image_path: imagePath,
          price: Number(form.get("price") || 0),
          commission_city_pct: Number(form.get("commission_city_pct") || 0),
          commission_provincial_pct: Number(
            form.get("commission_provincial_pct") || 0,
          ),
          is_active: true,
        })
        .select("id")
        .single();
      if (pkgError || !pkg) throw new Error(pkgError?.message ?? "Package failed");

      // 2) Idagdag ang contents (package_items).
      const { error: itemsError } = await supabase.from("package_items").insert(
        cleanItems.map((it) => ({
          package_id: pkg.id,
          product_id: it.product_id,
          quantity: it.quantity,
        })),
      );
      if (itemsError) throw new Error(itemsError.message);

      router.push("/dashboard/packages");
      router.refresh();
    } catch (err: any) {
      setError(err.message ?? "May naganap na error.");
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Detalye ng Package
        </h2>
        <div className="sm:col-span-2">
          <label className="form-label">Pangalan ng Package *</label>
          <input name="name" required className="form-input" placeholder="Starter Reseller Pack" />
        </div>
        <div>
          <label className="form-label">Presyo (PHP) *</label>
          <input name="price" type="number" step="0.01" min={0} required className="form-input" />
        </div>
      </section>

      {/* Commission settings */}
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Fixed Commission (%)
        </h2>
        <p className="col-span-full -mt-2 text-xs text-gray-500">
          Awtomatikong kinukwenta sa bawat na-approve na order.
        </p>
        <div>
          <label className="form-label">Para sa City Distributor (%) *</label>
          <input name="commission_city_pct" type="number" step="0.01" min={0} max={100} required className="form-input" />
        </div>
        <div>
          <label className="form-label">Para sa Provincial Distributor (%) *</label>
          <input name="commission_provincial_pct" type="number" step="0.01" min={0} max={100} required className="form-input" />
        </div>
      </section>

      {/* Image */}
      <section className="card">
        <h2 className="mb-4 font-semibold text-peanut-900">Larawan</h2>
        <div className="flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-peanut-50">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="preview" className="h-full w-full object-cover" />
            ) : (
              <span className="text-3xl">📦</span>
            )}
          </div>
          <input
            type="file"
            accept="image/*"
            onChange={onFileChange}
            className="text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-peanut-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-peanut-800"
          />
        </div>
      </section>

      {/* Contents */}
      <section className="card space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-peanut-900">Laman ng Package</h2>
          <button type="button" onClick={addRow} className="btn-secondary text-xs">
            + Dagdag na produkto
          </button>
        </div>
        {products.length === 0 && (
          <p className="text-sm text-amber-600">
            Walang produkto. Gumawa muna ng produkto bago mag-package.
          </p>
        )}
        {items.map((it, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <select
              className="form-input flex-1"
              value={it.product_id}
              onChange={(e) => updateItem(idx, { product_id: e.target.value })}
            >
              <option value="">— Pumili ng produkto —</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.variant ? ` (${p.variant})` : ""}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              className="form-input w-24"
              value={it.quantity}
              onChange={(e) =>
                updateItem(idx, { quantity: Number(e.target.value) })
              }
            />
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => removeRow(idx)}
                className="px-2 text-lg text-red-500 hover:text-red-700"
                aria-label="Tanggalin"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </section>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Sini-save..." : "I-save ang Package"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()}>
          Kanselahin
        </button>
      </div>
    </form>
  );
}

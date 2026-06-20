"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AddProductForm() {
  const router = useRouter();
  const supabase = createClient();

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImageFile(file);
    setPreview(file ? URL.createObjectURL(file) : null);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);

    try {
      let imagePath: string | null = null;

      // 1) I-upload muna ang larawan sa product-images bucket (kung meron).
      if (imageFile) {
        const ext = imageFile.name.split(".").pop();
        const fileName = `${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("product-images")
          .upload(fileName, imageFile, { cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(`Upload: ${uploadError.message}`);
        imagePath = fileName;
      }

      // 2) I-insert ang product record (RLS = admin lang).
      const { error: insertError } = await supabase.from("products").insert({
        name: String(form.get("name")),
        variant: (form.get("variant") as string) || null,
        sku: String(form.get("sku")),
        description: (form.get("description") as string) || null,
        image_path: imagePath,
        stock_quantity: Number(form.get("stock_quantity") || 0),
        price_provincial: Number(form.get("price_provincial") || 0),
        price_city: Number(form.get("price_city") || 0),
        srp: Number(form.get("srp") || 0),
        is_active: true,
      });
      if (insertError) throw new Error(insertError.message);

      router.push("/dashboard/products");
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
          Detalye ng Produkto
        </h2>
        <div>
          <label className="form-label">Pangalan *</label>
          <input name="name" required className="form-input" placeholder="Tasty Peanut Butter" />
        </div>
        <div>
          <label className="form-label">Variant / Sukat</label>
          <input name="variant" className="form-input" placeholder="340g Creamy" />
        </div>
        <div>
          <label className="form-label">SKU *</label>
          <input name="sku" required className="form-input" placeholder="TPB-340-CRM" />
        </div>
        <div>
          <label className="form-label">Stock Quantity</label>
          <input name="stock_quantity" type="number" min={0} defaultValue={0} className="form-input" />
        </div>
        <div className="sm:col-span-2">
          <label className="form-label">Description</label>
          <textarea name="description" rows={3} className="form-input" />
        </div>
      </section>

      {/* Image upload */}
      <section className="card">
        <h2 className="mb-4 font-semibold text-peanut-900">Larawan</h2>
        <div className="flex items-center gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-peanut-50">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="preview" className="h-full w-full object-cover" />
            ) : (
              <span className="text-3xl">🥜</span>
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

      {/* Locked pricing */}
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-3">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Locked Pricing (PHP)
        </h2>
        <p className="col-span-full -mt-2 text-xs text-gray-500">
          Ang mga presyong ito ang set mo bilang Admin. Hindi ito mababago ng
          mga distributor.
        </p>
        <div>
          <label className="form-label">Provincial Price *</label>
          <input name="price_provincial" type="number" step="0.01" min={0} required className="form-input" />
        </div>
        <div>
          <label className="form-label">City Price *</label>
          <input name="price_city" type="number" step="0.01" min={0} required className="form-input" />
        </div>
        <div>
          <label className="form-label">SRP *</label>
          <input name="srp" type="number" step="0.01" min={0} required className="form-input" />
        </div>
      </section>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Sini-save..." : "I-save ang Produkto"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()}>
          Kanselahin
        </button>
      </div>
    </form>
  );
}

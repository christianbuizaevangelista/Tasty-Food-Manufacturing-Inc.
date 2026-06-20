"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Province, City, UserRole } from "@/lib/types";

type ProvincialOption = {
  id: string;
  full_name: string;
  province_code: string | null;
};

export default function AddUserForm({
  provincialDistributors,
}: {
  provincialDistributors: ProvincialOption[];
}) {
  const router = useRouter();
  const supabase = createClient();

  const [provinces, setProvinces] = useState<Province[]>([]);
  const [cities, setCities] = useState<City[]>([]);

  const [role, setRole] = useState<UserRole>("provincial");
  const [provinceCode, setProvinceCode] = useState("");
  const [cityCode, setCityCode] = useState("");
  const [parentId, setParentId] = useState("");

  const [loadingCities, setLoadingCities] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // I-load ang lahat ng probinsya sa simula.
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("provinces")
        .select("code, name, region_code")
        .order("name");
      if (data) setProvinces(data as Province[]);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tuwing magbabago ang probinsya → i-load ang mga city/munisipyo nito.
  useEffect(() => {
    setCityCode("");
    setCities([]);
    if (!provinceCode) return;
    (async () => {
      setLoadingCities(true);
      const { data } = await supabase
        .from("cities")
        .select("code, name, province_code")
        .eq("province_code", provinceCode)
        .order("name");
      if (data) setCities(data as City[]);
      setLoadingCities(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceCode]);

  // Para sa City role: ipakita lang ang mga provincial distributor na
  // nasa parehong probinsya (sila ang magiging parent).
  const eligibleParents = provincialDistributors.filter(
    (p) => p.province_code === provinceCode,
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const payload = {
      full_name: form.get("full_name"),
      contact_number: form.get("contact_number"),
      email: form.get("email"),
      password: form.get("password"),
      role,
      province_code: provinceCode,
      city_code: role === "city" ? cityCode : null,
      parent_id: role === "city" ? parentId : null,
      gcash_number: form.get("gcash_number"),
      bank_name: form.get("bank_name"),
      bank_account_name: form.get("bank_account_name"),
      bank_account_number: form.get("bank_account_number"),
    };

    const res = await fetch("/api/users/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await res.json();

    if (!res.ok) {
      setError(result.error ?? "May naganap na error.");
      setSubmitting(false);
      return;
    }

    router.push("/dashboard/users");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Role */}
      <section className="card space-y-4">
        <h2 className="font-semibold text-peanut-900">Uri ng Account</h2>
        <div className="flex gap-3">
          {(["provincial", "city"] as const).map((r) => (
            <button
              type="button"
              key={r}
              onClick={() => setRole(r)}
              className={`flex-1 rounded-lg border px-4 py-3 text-sm font-medium transition ${
                role === r
                  ? "border-peanut-500 bg-peanut-50 text-peanut-900"
                  : "border-peanut-200 bg-white text-gray-600 hover:bg-peanut-50"
              }`}
            >
              {r === "provincial" ? "Provincial Distributor" : "City Distributor"}
            </button>
          ))}
        </div>
      </section>

      {/* Basic info */}
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Impormasyon
        </h2>
        <div>
          <label className="form-label">Pangalan *</label>
          <input name="full_name" required className="form-input" />
        </div>
        <div>
          <label className="form-label">Contact Number</label>
          <input name="contact_number" className="form-input" placeholder="09XX..." />
        </div>
        <div>
          <label className="form-label">Login Email *</label>
          <input name="email" type="email" required className="form-input" />
        </div>
        <div>
          <label className="form-label">Temporary Password *</label>
          <input name="password" type="text" required minLength={6} className="form-input" />
        </div>
      </section>

      {/* Territory */}
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">Teritoryo</h2>
        <div>
          <label className="form-label">Probinsya *</label>
          <select
            className="form-input"
            value={provinceCode}
            onChange={(e) => setProvinceCode(e.target.value)}
            required
          >
            <option value="">— Pumili ng probinsya —</option>
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {role === "city" && (
          <>
            <div>
              <label className="form-label">City / Munisipyo *</label>
              <select
                className="form-input"
                value={cityCode}
                onChange={(e) => setCityCode(e.target.value)}
                required
                disabled={!provinceCode || loadingCities}
              >
                <option value="">
                  {loadingCities ? "Naglo-load..." : "— Pumili ng city —"}
                </option>
                {cities.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="form-label">Parent Provincial Distributor *</label>
              <select
                className="form-input"
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                required
                disabled={!provinceCode}
              >
                <option value="">— Pumili ng provincial distributor —</option>
                {eligibleParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
              {provinceCode && eligibleParents.length === 0 && (
                <p className="mt-1 text-xs text-amber-600">
                  Walang provincial distributor sa probinsyang ito. Gumawa muna ng
                  provincial bago mag-city.
                </p>
              )}
            </div>
          </>
        )}
      </section>

      {/* Payout details */}
      <section className="card grid grid-cols-1 gap-4 sm:grid-cols-2">
        <h2 className="col-span-full font-semibold text-peanut-900">
          Payout Details (para sa komisyon)
        </h2>
        <div>
          <label className="form-label">GCash Number</label>
          <input name="gcash_number" className="form-input" placeholder="09XX..." />
        </div>
        <div>
          <label className="form-label">Bank Name</label>
          <input name="bank_name" className="form-input" />
        </div>
        <div>
          <label className="form-label">Account Name</label>
          <input name="bank_account_name" className="form-input" />
        </div>
        <div>
          <label className="form-label">Account Number</label>
          <input name="bank_account_number" className="form-input" />
        </div>
      </section>

      {error && (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? "Ginagawa..." : "Gumawa ng Account"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => router.back()}
        >
          Kanselahin
        </button>
      </div>
    </form>
  );
}

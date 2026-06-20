import { createClient } from "@/lib/supabase/server";
import { requireUser, formatPHP, ROLE_LABELS } from "@/lib/auth";
import { COMMISSION_STATUS_LABELS, statusBadgeClass } from "@/lib/format";
import DisburseButton from "@/components/DisburseButton";

export default async function CommissionsPage() {
  const user = await requireUser();
  const supabase = createClient();
  const isAdmin = user.role === "admin";

  // RLS: admin = lahat; iba = sariling commission lang.
  const { data: rows } = await supabase
    .from("commissions")
    .select(
      `id, amount, tier, status, xendit_disbursement_id, created_at, paid_at,
       beneficiary:beneficiary_id(full_name)`,
    )
    .order("created_at", { ascending: false });

  const commissions = rows ?? [];

  // Buod ng kabuuang halaga.
  const total = commissions.reduce((sum: number, c: any) => sum + Number(c.amount), 0);
  const totalPaid = commissions
    .filter((c: any) => c.status === "paid")
    .reduce((sum: number, c: any) => sum + Number(c.amount), 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-peanut-900">Komisyon</h1>
        <p className="text-sm text-gray-500">
          {isAdmin
            ? "Auto-computed na komisyon. I-disburse via Xendit (naka-stub muna)."
            : "Ang iyong mga komisyon mula sa mga na-approve na order."}
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 sm:max-w-md">
        <div className="card">
          <p className="text-sm text-gray-500">Kabuuang Komisyon</p>
          <p className="mt-1 text-2xl font-bold text-peanut-800">
            {formatPHP(total)}
          </p>
        </div>
        <div className="card">
          <p className="text-sm text-gray-500">Bayad na</p>
          <p className="mt-1 text-2xl font-bold text-green-600">
            {formatPHP(totalPaid)}
          </p>
        </div>
      </div>

      {commissions.length === 0 ? (
        <div className="card text-center text-sm text-gray-500">
          Wala pang komisyon. Nabubuo ito kapag na-approve ang isang order.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-peanut-100 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-peanut-50 text-xs uppercase text-peanut-700">
              <tr>
                {isAdmin && <th className="px-4 py-3">Beneficiary</th>}
                <th className="px-4 py-3">Tier</th>
                <th className="px-4 py-3">Halaga</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Petsa</th>
                {isAdmin && <th className="px-4 py-3 text-right">Aksyon</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-peanut-50">
              {commissions.map((c: any) => (
                <tr key={c.id} className="hover:bg-peanut-50/50">
                  {isAdmin && (
                    <td className="px-4 py-3 text-gray-700">
                      {c.beneficiary?.full_name ?? "—"}
                    </td>
                  )}
                  <td className="px-4 py-3 text-gray-600">
                    {ROLE_LABELS[c.tier as keyof typeof ROLE_LABELS]}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-800">
                    {formatPHP(c.amount)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(c.status)}`}
                    >
                      {COMMISSION_STATUS_LABELS[c.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-400">
                    {new Date(c.created_at).toLocaleDateString("en-PH")}
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <DisburseButton commissionId={c.id} status={c.status} />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, ROLE_LABELS } from "@/lib/auth";

// Admin-only na listahan ng lahat ng distributor accounts.
export default async function UsersListPage() {
  await requireAdmin();
  const supabase = createClient();

  // Kunin ang mga distributor kasama ang pangalan ng teritoryo (PSGC join).
  const { data: users } = await supabase
    .from("users")
    .select(
      `id, full_name, email, role, contact_number, is_active,
       province:provinces(name),
       city:cities(name),
       parent:parent_id(full_name)`,
    )
    .neq("role", "admin")
    .order("role")
    .order("full_name");

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-peanut-900">Mga Distributor</h1>
          <p className="text-sm text-gray-500">
            Lahat ng Provincial at City Distributor accounts.
          </p>
        </div>
        <Link href="/dashboard/users/new" className="btn-primary">
          + Magdagdag
        </Link>
      </div>

      {!users || users.length === 0 ? (
        <div className="card text-center text-sm text-gray-500">
          Wala pang distributor. I-click ang “Magdagdag” para magsimula.
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-peanut-100 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-peanut-50 text-xs uppercase text-peanut-700">
              <tr>
                <th className="px-4 py-3">Pangalan</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Teritoryo</th>
                <th className="px-4 py-3">Parent</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-peanut-50">
              {users.map((u: any) => (
                <tr key={u.id} className="hover:bg-peanut-50/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-gray-800">{u.full_name}</p>
                    <p className="text-xs text-gray-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-peanut-100 px-2 py-0.5 text-xs font-medium text-peanut-800">
                      {ROLE_LABELS[u.role as keyof typeof ROLE_LABELS]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.city?.name ? `${u.city.name}, ` : ""}
                    {u.province?.name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.parent?.full_name ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.contact_number ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    {u.is_active ? (
                      <span className="text-green-600">● Active</span>
                    ) : (
                      <span className="text-gray-400">○ Inactive</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import AddUserForm from "@/components/AddUserForm";

// Admin-only na pahina para magdagdag ng Provincial o City Distributor.
export default async function NewUserPage() {
  await requireAdmin();
  const supabase = createClient();

  // Kunin ang mga provincial distributor (magiging parent options ng city).
  const { data: provincials } = await supabase
    .from("users")
    .select("id, full_name, province_code")
    .eq("role", "provincial")
    .order("full_name");

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/dashboard/users"
          className="text-sm text-peanut-600 hover:underline"
        >
          ← Bumalik sa listahan
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-peanut-900">
          Magdagdag ng Distributor
        </h1>
        <p className="text-sm text-gray-500">
          Gumawa ng bagong Provincial o City Distributor account.
        </p>
      </div>

      <AddUserForm provincialDistributors={provincials ?? []} />
    </div>
  );
}

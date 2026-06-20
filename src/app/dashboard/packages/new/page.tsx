import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import AddPackageForm from "@/components/AddPackageForm";

// Admin-only: gumawa ng Reseller Package offer.
export default async function NewPackagePage() {
  await requireAdmin();
  const supabase = createClient();

  const { data: products } = await supabase
    .from("products")
    .select("id, name, variant")
    .eq("is_active", true)
    .order("name");

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/dashboard/packages"
          className="text-sm text-peanut-600 hover:underline"
        >
          ← Bumalik sa packages
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-peanut-900">
          Gumawa ng Reseller Package
        </h1>
      </div>
      <AddPackageForm products={products ?? []} />
    </div>
  );
}

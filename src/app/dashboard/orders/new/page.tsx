import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import CreateOrderForm from "@/components/CreateOrderForm";

// City Distributor lang ang pwedeng bumuo ng order mula sa isang package.
export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: { package?: string };
}) {
  const user = await requireUser();
  if (user.role !== "city") redirect("/dashboard/orders");

  const packageId = searchParams.package;
  if (!packageId) redirect("/dashboard/packages");

  const supabase = createClient();
  const { data: pkg } = await supabase
    .from("packages")
    .select("id, name, price, is_active")
    .eq("id", packageId)
    .single();

  if (!pkg || !pkg.is_active) redirect("/dashboard/packages");

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/dashboard/packages"
          className="text-sm text-peanut-600 hover:underline"
        >
          ← Bumalik sa packages
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-peanut-900">Bumuo ng Order</h1>
      </div>
      <CreateOrderForm
        packageId={pkg.id}
        packageName={pkg.name}
        defaultAmount={pkg.price}
      />
    </div>
  );
}

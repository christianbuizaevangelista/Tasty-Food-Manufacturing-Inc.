import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import AddProductForm from "@/components/AddProductForm";

// Admin-only na pahina para magdagdag ng produkto (may image upload + locked pricing).
export default async function NewProductPage() {
  await requireAdmin();

  return (
    <div>
      <div className="mb-6">
        <Link
          href="/dashboard/products"
          className="text-sm text-peanut-600 hover:underline"
        >
          ← Bumalik sa catalog
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-peanut-900">
          Magdagdag ng Produkto
        </h1>
      </div>
      <AddProductForm />
    </div>
  );
}

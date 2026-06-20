import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUser, formatPHP } from "@/lib/auth";

function imageUrl(path: string | null): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/product-images/${path}`;
}

export default async function PackagesPage() {
  const user = await requireUser();
  const supabase = createClient();
  const isAdmin = user.role === "admin";
  const isCity = user.role === "city";

  // Kunin ang packages + contents (products + quantities).
  const { data: rows } = await supabase
    .from("packages")
    .select(
      `id, name, image_path, price, commission_city_pct, commission_provincial_pct, is_active,
       items:package_items(quantity, product:products(name, variant))`,
    )
    .order("created_at", { ascending: false });

  const packages = rows ?? [];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-peanut-900">Reseller Packages</h1>
          <p className="text-sm text-gray-500">
            {isAdmin
              ? "Lahat ng package offers (products + quantities + commission %)."
              : "Mga package na pwede mong i-market — kahit cross-area."}
          </p>
        </div>
        {isAdmin && (
          <Link href="/dashboard/packages/new" className="btn-primary">
            + Gumawa ng Package
          </Link>
        )}
      </div>

      {packages.length === 0 ? (
        <div className="card text-center text-sm text-gray-500">
          Wala pang package.
          {isAdmin && " I-click ang “Gumawa ng Package”."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg: any) => {
            const url = imageUrl(pkg.image_path);
            return (
              <div key={pkg.id} className="card flex flex-col">
                <div className="mb-3 flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-peanut-50">
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={pkg.name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-4xl">📦</span>
                  )}
                </div>

                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-gray-800">{pkg.name}</h3>
                  {!pkg.is_active && (
                    <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] uppercase text-gray-500">
                      Inactive
                    </span>
                  )}
                </div>
                <p className="text-lg font-bold text-peanut-800">
                  {formatPHP(pkg.price)}
                </p>

                <ul className="mt-2 space-y-0.5 text-xs text-gray-500">
                  {pkg.items?.map((it: any, i: number) => (
                    <li key={i}>
                      • {it.quantity}× {it.product?.name}
                      {it.product?.variant ? ` (${it.product.variant})` : ""}
                    </li>
                  ))}
                </ul>

                {isAdmin && (
                  <div className="mt-3 border-t border-peanut-50 pt-2 text-xs text-gray-500">
                    Commission: City {pkg.commission_city_pct}% · Provincial{" "}
                    {pkg.commission_provincial_pct}%
                  </div>
                )}

                {isCity && pkg.is_active && (
                  <Link
                    href={`/dashboard/orders/new?package=${pkg.id}`}
                    className="btn-primary mt-3 w-full"
                  >
                    Bumuo ng Order
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

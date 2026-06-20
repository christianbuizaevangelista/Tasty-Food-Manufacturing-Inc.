import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUser, formatPHP } from "@/lib/auth";

// Bumubuo ng public URL para sa larawan sa product-images bucket.
function imageUrl(path: string | null): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${base}/storage/v1/object/public/product-images/${path}`;
}

export default async function ProductsPage() {
  const user = await requireUser();
  const supabase = createClient();
  const isAdmin = user.role === "admin";

  // Admin → base table (lahat ng presyo + stock). Distributor → catalog view
  // (applicable na presyo lang + SRP). Pinapatupad ng RLS ang pagkakaiba.
  const { data: rows } = isAdmin
    ? await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false })
    : await supabase.from("catalog").select("*").order("name");

  const products = rows ?? [];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-peanut-900">Mga Produkto</h1>
          <p className="text-sm text-gray-500">
            {isAdmin
              ? "Buong catalog na may lahat ng presyo at stock."
              : "Ang iyong applicable na presyo + SRP (locked, hindi nababago)."}
          </p>
        </div>
        {isAdmin && (
          <Link href="/dashboard/products/new" className="btn-primary">
            + Magdagdag ng Produkto
          </Link>
        )}
      </div>

      {products.length === 0 ? (
        <div className="card text-center text-sm text-gray-500">
          Wala pang produkto.
          {isAdmin && " I-click ang “Magdagdag ng Produkto”."}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p: any) => {
            const url = imageUrl(p.image_path);
            const lowStock = isAdmin && p.stock_quantity < 20;
            return (
              <div key={p.id} className="card flex flex-col">
                <div className="mb-3 flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-peanut-50">
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={url}
                      alt={p.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-4xl">🥜</span>
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-gray-800">{p.name}</h3>
                    {!isAdmin && p.my_price == null && (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </div>
                  {p.variant && (
                    <p className="text-xs text-gray-500">{p.variant}</p>
                  )}
                  <p className="mt-0.5 text-xs text-gray-400">SKU: {p.sku}</p>
                </div>

                <div className="mt-3 space-y-1 border-t border-peanut-50 pt-3 text-sm">
                  {isAdmin ? (
                    <>
                      <PriceRow label="Provincial" value={p.price_provincial} />
                      <PriceRow label="City" value={p.price_city} />
                      <PriceRow label="SRP" value={p.srp} muted />
                      <div className="flex justify-between pt-1">
                        <span className="text-gray-500">Stock</span>
                        <span
                          className={
                            lowStock
                              ? "font-semibold text-amber-600"
                              : "font-medium text-gray-700"
                          }
                        >
                          {p.stock_quantity}
                          {lowStock && " ⚠️"}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-gray-500">Presyo mo</span>
                        <span className="font-semibold text-peanut-800">
                          {p.my_price != null ? formatPHP(p.my_price) : "—"}
                        </span>
                      </div>
                      <PriceRow label="SRP" value={p.srp} muted />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function PriceRow({
  label,
  value,
  muted,
}: {
  label: string;
  value: number;
  muted?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-gray-500">{label}</span>
      <span className={muted ? "text-gray-500" : "font-medium text-gray-700"}>
        {formatPHP(value ?? 0)}
      </span>
    </div>
  );
}

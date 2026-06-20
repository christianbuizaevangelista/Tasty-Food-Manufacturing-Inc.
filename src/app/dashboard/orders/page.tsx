import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUser, formatPHP } from "@/lib/auth";
import {
  PAYMENT_STATUS_LABELS,
  ORDER_STATUS_LABELS,
  statusBadgeClass,
} from "@/lib/format";
import OrderAdminActions from "@/components/OrderAdminActions";

export default async function OrdersPage() {
  const user = await requireUser();
  const supabase = createClient();
  const isAdmin = user.role === "admin";

  // RLS na ang bahala sa scoping: admin = lahat; city = sarili; provincial =
  // mga order ng kanilang city distributors.
  const { data: rows } = await supabase
    .from("orders")
    .select(
      `id, buyer_name, buyer_contact, buyer_address, amount, proof_path,
       payment_status, order_status, spx_tracking_number, created_at,
       package:packages(name),
       seller:city_distributor_id(full_name)`,
    )
    .order("created_at", { ascending: false });

  const orders = rows ?? [];

  // Para sa admin: bumuo ng signed URL para sa bawat private proof image.
  const proofUrls = new Map<string, string>();
  if (isAdmin) {
    for (const o of orders as any[]) {
      if (o.proof_path) {
        const { data } = await supabase.storage
          .from("payment-proofs")
          .createSignedUrl(o.proof_path, 300); // 5 min
        if (data?.signedUrl) proofUrls.set(o.id, data.signedUrl);
      }
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-peanut-900">Mga Order</h1>
        <p className="text-sm text-gray-500">
          {isAdmin
            ? "I-approve ang proof of payment at i-update ang SPX tracking (dropship)."
            : user.role === "city"
              ? "Mga order na ginawa mo. Mag-umpisa sa Reseller Packages."
              : "Mga order ng iyong mga City Distributor."}
        </p>
      </div>

      {user.role === "city" && (
        <div className="mb-4">
          <Link href="/dashboard/packages" className="btn-primary">
            + Bumuo ng Order (mula sa Package)
          </Link>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="card text-center text-sm text-gray-500">
          Wala pang order.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o: any) => (
            <div key={o.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-800">{o.buyer_name}</p>
                  <p className="text-xs text-gray-400">
                    {o.package?.name ?? "—"} · {formatPHP(o.amount)}
                  </p>
                  {isAdmin && o.seller?.full_name && (
                    <p className="text-xs text-gray-400">
                      Seller: {o.seller.full_name}
                    </p>
                  )}
                  {o.buyer_address && (
                    <p className="mt-1 max-w-md text-xs text-gray-500">
                      📍 {o.buyer_address}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(o.payment_status)}`}
                  >
                    {PAYMENT_STATUS_LABELS[o.payment_status]}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClass(o.order_status)}`}
                  >
                    🚚 {ORDER_STATUS_LABELS[o.order_status]}
                  </span>
                  {o.spx_tracking_number && (
                    <a
                      href={`https://spx.ph/track?tracking_number=${encodeURIComponent(o.spx_tracking_number)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-peanut-600 hover:underline"
                    >
                      Track: {o.spx_tracking_number} ↗
                    </a>
                  )}
                </div>
              </div>

              {/* Proof of payment — Admin lang nakakakita (private bucket). */}
              {isAdmin && proofUrls.has(o.id) && (
                <div className="mt-3 border-t border-peanut-50 pt-3">
                  <a
                    href={proofUrls.get(o.id)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-medium text-peanut-600 hover:underline"
                  >
                    🔒 Tingnan ang proof of payment ↗
                  </a>
                </div>
              )}

              {/* Admin actions */}
              {isAdmin && (
                <div className="mt-3 border-t border-peanut-50 pt-3">
                  <OrderAdminActions
                    orderId={o.id}
                    paymentStatus={o.payment_status}
                    orderStatus={o.order_status}
                    trackingNumber={o.spx_tracking_number}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

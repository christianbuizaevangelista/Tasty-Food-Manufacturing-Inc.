import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireUser, ROLE_LABELS } from "@/lib/auth";

// Maliit na stat card.
function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="card">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-peanut-800">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-400">{hint}</p>}
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requireUser();
  const supabase = createClient();

  // Gagamitin natin ang `head: true` para kunin LANG ang bilang (count),
  // at lahat ay automatically na-scope na ng RLS sa kung ano ang nakikita
  // ng kasalukuyang user.
  const countOf = async (
    table: string,
    filter?: (q: any) => any,
  ): Promise<number> => {
    let query = supabase.from(table).select("*", { count: "exact", head: true });
    if (filter) query = filter(query);
    const { count } = await query;
    return count ?? 0;
  };

  // Mga stat na nakikita base sa role.
  const stats: { label: string; value: number; hint?: string }[] = [];

  if (user.role === "admin") {
    const [provincial, city, resellers, products] = await Promise.all([
      countOf("users", (q) => q.eq("role", "provincial")),
      countOf("users", (q) => q.eq("role", "city")),
      countOf("resellers", (q) => q.eq("is_active", true)),
      countOf("products"),
    ]);
    // Low-stock warning: produktong mababa na ang stock (< 20).
    const { data: lowStock } = await supabase
      .from("products")
      .select("id, name, stock_quantity")
      .lt("stock_quantity", 20)
      .eq("is_active", true);

    stats.push(
      { label: "Provincial Distributors", value: provincial },
      { label: "City Distributors", value: city },
      { label: "Active na Resellers", value: resellers, hint: "Buong bansa" },
      { label: "Mga Produkto", value: products },
    );

    return (
      <div>
        <Header user={user} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s) => (
            <StatCard key={s.label} {...s} />
          ))}
        </div>

        {lowStock && lowStock.length > 0 && (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
            <p className="mb-2 font-semibold text-amber-800">
              ⚠️ Low-stock warning ({lowStock.length})
            </p>
            <ul className="space-y-1 text-sm text-amber-700">
              {lowStock.map((p) => (
                <li key={p.id}>
                  {p.name} — natitira: <strong>{p.stock_quantity}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        <QuickLinks role={user.role} />
      </div>
    );
  }

  if (user.role === "provincial") {
    const [cityCount, resellers] = await Promise.all([
      countOf("users", (q) => q.eq("role", "city")), // RLS = sariling cities lang
      countOf("resellers", (q) => q.eq("is_active", true)), // RLS = sa probinsya
    ]);
    // Bilang ng produkto via catalog view (distributors).
    const { count: productCount } = await supabase
      .from("catalog")
      .select("*", { count: "exact", head: true });

    stats.push(
      { label: "City Distributors (under mo)", value: cityCount },
      { label: "Active na Resellers", value: resellers, hint: "Sa probinsya mo" },
      { label: "Available na Produkto", value: productCount ?? 0 },
    );
  } else {
    // city
    const resellers = await countOf("resellers", (q) => q.eq("is_active", true));
    const { count: productCount } = await supabase
      .from("catalog")
      .select("*", { count: "exact", head: true });

    stats.push(
      { label: "Mga Reseller mo", value: resellers, hint: "Sa barangay mo" },
      { label: "Available na Produkto", value: productCount ?? 0 },
    );
  }

  return (
    <div>
      <Header user={user} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <StatCard key={s.label} {...s} />
        ))}
      </div>
      <QuickLinks role={user.role} />
    </div>
  );
}

function Header({
  user,
}: {
  user: { full_name: string; role: "admin" | "provincial" | "city" };
}) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold text-peanut-900">
        Kumusta, {user.full_name.split(" ")[0]}! 👋
      </h1>
      <p className="text-sm text-gray-500">
        Naka-login bilang {ROLE_LABELS[user.role]}
      </p>
    </div>
  );
}

function QuickLinks({ role }: { role: "admin" | "provincial" | "city" }) {
  return (
    <div className="mt-8">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-gray-500">
        Mabilis na aksyon
      </h2>
      <div className="flex flex-wrap gap-3">
        {role === "admin" && (
          <>
            <Link href="/dashboard/users/new" className="btn-primary">
              + Magdagdag ng Distributor
            </Link>
            <Link href="/dashboard/products/new" className="btn-secondary">
              + Magdagdag ng Produkto
            </Link>
          </>
        )}
        <Link href="/dashboard/products" className="btn-secondary">
          Tingnan ang Catalog
        </Link>
      </div>
    </div>
  );
}

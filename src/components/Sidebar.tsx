"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AppUser } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/format";

// Bawat nav item ay may listahan ng roles na pwedeng makakita nito.
type NavItem = {
  href: string;
  label: string;
  icon: string;
  roles: AppUser["role"][];
  badge?: string;
};

const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "📊", roles: ["admin", "provincial", "city"] },
  { href: "/dashboard/users", label: "Mga Distributor", icon: "👥", roles: ["admin"] },
  { href: "/dashboard/products", label: "Mga Produkto", icon: "🥜", roles: ["admin", "provincial", "city"] },
  { href: "/dashboard/network", label: "Network", icon: "🌐", roles: ["admin", "provincial", "city"], badge: "Soon" },
  { href: "/dashboard/packages", label: "Reseller Packages", icon: "📦", roles: ["admin", "provincial", "city"], badge: "Soon" },
  { href: "/dashboard/orders", label: "Mga Order", icon: "🚚", roles: ["admin", "provincial", "city"], badge: "Soon" },
  { href: "/dashboard/commissions", label: "Komisyon", icon: "💸", roles: ["admin", "provincial", "city"], badge: "Soon" },
];

export default function Sidebar({ user }: { user: AppUser }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-peanut-100 bg-white">
      <div className="flex items-center gap-2 border-b border-peanut-100 px-5 py-4">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-peanut-600 text-lg">
          🥜
        </span>
        <div>
          <p className="text-sm font-bold leading-tight text-peanut-900">
            Tasty Distribution
          </p>
          <p className="text-xs text-peanut-600">Network Manager</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-4">
        {items.map((item) => {
          const active =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-peanut-100 text-peanut-900"
                  : "text-gray-600 hover:bg-peanut-50 hover:text-peanut-800"
              }`}
            >
              <span className="flex items-center gap-3">
                <span>{item.icon}</span>
                {item.label}
              </span>
              {item.badge && (
                <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-gray-500">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-peanut-100 p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-semibold text-gray-800">
            {user.full_name}
          </p>
          <p className="truncate text-xs text-peanut-600">
            {ROLE_LABELS[user.role]}
          </p>
        </div>
        <form action="/api/auth/signout" method="post">
          <button type="submit" className="btn-secondary w-full text-xs">
            Mag-logout
          </button>
        </form>
      </div>
    </aside>
  );
}

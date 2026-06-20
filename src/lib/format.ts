import type { UserRole } from "@/lib/types";

// Pure helpers na ligtas gamitin sa Client at Server Components
// (walang server-only imports tulad ng next/headers).

// Magaan na helper para sa pag-format ng pera (PHP).
export function formatPHP(amount: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
  }).format(amount);
}

// Pang-display na label ng bawat role.
export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin (Principal)",
  provincial: "Provincial Distributor",
  city: "City Distributor",
};

// Mga label (Filipino) para sa status enums.
export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  awaiting: "Naghihintay ng approval",
  approved: "Approved",
  rejected: "Rejected",
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  packed: "Naka-pack",
  shipped: "Na-ship",
  delivered: "Na-deliver",
};

export const COMMISSION_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  processing: "Pinoproseso",
  paid: "Bayad na",
  failed: "Nabigo",
};

// Tailwind classes para sa status badge (kulay base sa status).
export function statusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
    case "paid":
    case "delivered":
      return "bg-green-100 text-green-700";
    case "rejected":
    case "failed":
      return "bg-red-100 text-red-700";
    case "processing":
    case "shipped":
    case "packed":
      return "bg-blue-100 text-blue-700";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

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

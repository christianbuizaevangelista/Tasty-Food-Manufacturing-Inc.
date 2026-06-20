// ─────────────────────────────────────────────────────────────
// Shared TypeScript types para sa buong app.
// ─────────────────────────────────────────────────────────────

// Tatlong roles na may system login.
export type UserRole = "admin" | "provincial" | "city";

// Status ng commission payout (gagamitin sa Phase 6).
export type CommissionStatus = "pending" | "processing" | "paid" | "failed";

// Status ng order / package logistics.
export type OrderStatus = "pending" | "packed" | "shipped" | "delivered";

// Status ng proof-of-payment approval.
export type PaymentStatus = "awaiting" | "approved" | "rejected";

// Rekord ng isang distributor account (users table).
export interface AppUser {
  id: string;
  role: UserRole;
  full_name: string;
  contact_number: string | null;
  email: string;
  // Teritoryo — galing sa PSGC.
  province_code: string | null;
  city_code: string | null;
  // Para sa city distributor: sino ang parent provincial distributor.
  parent_id: string | null;
  // Payout details (para sa commission disbursement).
  gcash_number: string | null;
  bank_name: string | null;
  bank_account_name: string | null;
  bank_account_number: string | null;
  is_active: boolean;
  created_at: string;
}

// Produkto na may locked pricing.
export interface Product {
  id: string;
  name: string;
  variant: string | null;
  sku: string;
  description: string | null;
  image_path: string | null;
  stock_quantity: number;
  // Locked pricing — Admin lang ang pwedeng mag-set.
  price_provincial: number;
  price_city: number;
  srp: number;
  is_active: boolean;
  created_at: string;
}

// PSGC geographic records.
export interface Province {
  code: string;
  name: string;
  region_code: string | null;
}

export interface City {
  code: string;
  name: string;
  province_code: string;
}

export interface Barangay {
  code: string;
  name: string;
  city_code: string;
}

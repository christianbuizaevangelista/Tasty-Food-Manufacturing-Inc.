import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { AppUser } from "@/lib/types";

// Re-export ng client-safe helpers para hindi masira ang mga lumang import.
export { formatPHP, ROLE_LABELS } from "@/lib/format";

// Kinukuha ang naka-login na user + ang profile record nito mula sa users table.
// Kung walang session o walang profile, ire-redirect pabalik sa /login.
export async function requireUser(): Promise<AppUser> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    // May auth account pero walang profile — depektibong state, mag-logout.
    redirect("/login");
  }

  return profile as AppUser;
}

// Tinitiyak na admin ang user; kung hindi, ibabalik sa dashboard.
export async function requireAdmin(): Promise<AppUser> {
  const user = await requireUser();
  if (user.role !== "admin") {
    redirect("/dashboard");
  }
  return user;
}

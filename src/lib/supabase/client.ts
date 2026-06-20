import { createBrowserClient } from "@supabase/ssr";

// Supabase client para sa Client Components (tumatakbo sa browser).
// Gumagamit ng anon key — protektado pa rin ng RLS sa database level.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Supabase client para sa Server Components, Route Handlers, at Server Actions.
// Binabasa/sinusulat ang session sa pamamagitan ng cookies.
export function createClient() {
  const cookieStore = cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(
          cookiesToSet: { name: string; value: string; options?: any }[],
        ) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Tinatawag mula sa isang Server Component — pwedeng balewalain
            // dahil ang middleware ang nagre-refresh ng session cookies.
          }
        },
      },
    },
  );
}

import { createClient } from "@supabase/supabase-js";

// ⚠️ SERVER-SIDE LANG! Gumagamit ito ng SERVICE ROLE KEY na lumalampas sa RLS.
// Huwag kailanman i-import sa Client Component. Ginagamit lang sa API routes
// (hal. pag-create ng auth user + users record nang sabay-sabay).
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Kulang ang NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY sa environment.",
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

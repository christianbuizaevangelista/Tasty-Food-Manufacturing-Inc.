import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Nila-log out ang user at ibinabalik sa login page.
export async function POST(request: Request) {
  const supabase = createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(new URL("/login", request.url), {
    status: 302,
  });
}

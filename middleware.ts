import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// Root middleware — pinapatakbo sa bawat request maliban sa static assets.
export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * I-match lahat ng request paths maliban sa:
     * - _next/static, _next/image (Next.js internals)
     * - favicon.ico at mga common na image files
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

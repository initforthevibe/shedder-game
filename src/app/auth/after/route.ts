import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { signedInDestination } from "@/lib/auth/signedInDestination";

/**
 * Where the browser goes right after a passkey sign-in (the session cookie is already set by the
 * browser client): new players to /welcome, everyone else to `next` (validated). Signed out, back
 * to /login.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const next = request.nextUrl.searchParams.get("next");
  if (!user) return NextResponse.redirect(new URL("/login?error=passkey_failed", request.url));
  const path = await signedInDestination(supabase, user.id, next, "auth/after");
  return NextResponse.redirect(new URL(path, request.url));
}

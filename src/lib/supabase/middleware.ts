import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { readSupabaseEnv, warnSupabaseEnvMissing } from "./env";
import { REF_COOKIE, REF_PARAM, parseRefCode, refCookieOptions } from "@/lib/invites/referral";

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const env = readSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!env) {
    // No session refresh without env (DEV-457). This only skips the refresh: it grants nothing, every
    // protected page and route still checks the user itself, and with no env that check fails closed.
    warnSupabaseEnvMissing("session proxy");
    return response;
  }
  const supabase = createServerClient(
    env.url,
    env.anonKey,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          if (headers) {
            for (const [key, value] of Object.entries(headers)) {
              response.headers.set(key, value);
            }
          }
        },
      },
    },
  );
  // Refresh an expired session. getClaims verifies the JWT locally (the project uses asymmetric
  // keys) and calls the Auth server only when a refresh is due, instead of one round trip on every
  // request. Pages and routes that need a trusted user still call getUser themselves.
  const { data: claimsData } = await supabase.auth.getClaims();
  const user = claimsData?.claims?.sub ? claimsData.claims : null;

  // An invite link (?ref=<code>) opened by a signed-out visitor: remember the code for the sign-up
  // that follows (DEV-589). Someone who is signed in already has an account and is never credited;
  // the first code wins, a later link does not replace it; anything that is not a code is ignored.
  if (!user && !request.cookies.get(REF_COOKIE)) {
    const ref = parseRefCode(request.nextUrl.searchParams.get(REF_PARAM));
    if (ref) response.cookies.set(REF_COOKIE, ref, refCookieOptions(process.env.NODE_ENV === "production"));
  }
  return response;
}

import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase public env, read in one place (DEV-457). A missing variable must not 500 the whole
 * site: public pages still render. It must also never grant anything: every fallback below is
 * "signed out", and anything that needs the database throws a clear error (a 500, never access).
 */
export type SupabaseEnv = { url: string; anonKey: string };

export function readSupabaseEnv(
  env: Record<string, string | undefined> = process.env,
): SupabaseEnv | null {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

let warned = false;

/** One console warning per process (per tab in the browser), never per request. */
export function warnSupabaseEnvMissing(where: string): void {
  if (warned) return;
  warned = true;
  console.warn(
    `[supabase] NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is missing (${where}). ` +
      "Running signed out: public pages render, sign-in and anything that needs the database fails.",
  );
}

/** Test hook: forget that the warning was shown. */
export function resetSupabaseEnvWarning(): void {
  warned = false;
}

const MISSING = "Supabase env is missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY)";

/**
 * A client for a project with no env: `auth.getUser` / `getSession` / `getClaims` answer "nobody
 * is signed in", `signOut` succeeds, every other auth call answers an error, and any other use
 * (queries, rpc, channels, storage) throws. Guarded pages therefore redirect to sign-in and API
 * routes answer 401, and nothing can read or write data.
 */
export function signedOutClient(): SupabaseClient {
  const error = new Error(MISSING);
  const failed = async () => ({ data: { user: null, session: null }, error });
  const auth = new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "then") return undefined;
        if (prop === "getUser") return async () => ({ data: { user: null }, error });
        if (prop === "getSession") return async () => ({ data: { session: null }, error });
        if (prop === "getClaims") return async () => ({ data: null, error });
        if (prop === "signOut") return async () => ({ error: null });
        return failed;
      },
    },
  );
  return new Proxy(
    {},
    {
      get(_t, prop) {
        if (prop === "auth") return auth;
        if (prop === "then") return undefined;
        throw new Error(`${MISSING}: cannot use "${String(prop)}"`);
      },
    },
  ) as unknown as SupabaseClient;
}

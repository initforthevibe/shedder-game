import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { readSupabaseEnv, signedOutClient, warnSupabaseEnvMissing } from "./env";

export async function createClient() {
  const env = readSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!env) {
    warnSupabaseEnvMissing("server client");
    return signedOutClient();
  }
  const cookieStore = await cookies();
  return createServerClient(
    env.url,
    env.anonKey,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (cookiesToSet) => {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // called from a Server Component: middleware handles refresh
          }
        },
      },
    },
  );
}

/** Service-role client for the game move loop. NEVER import from client components. */
import { createClient as createBareClient } from "@supabase/supabase-js";

export function createServiceClient() {
  return createBareClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
}

import { createBrowserClient } from "@supabase/ssr";
import { readSupabaseEnv, signedOutClient, warnSupabaseEnvMissing } from "./env";

export function createClient() {
  // Literal process.env.NEXT_PUBLIC_* reads: Next inlines them into the browser bundle only so.
  const env = readSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
  if (!env) {
    warnSupabaseEnvMissing("browser client");
    return signedOutClient();
  }
  return createBrowserClient(
    env.url,
    env.anonKey,
    // Passkey methods are experimental in supabase-js; the flag only makes them callable. Whether
    // any passkey key shows is the NEXT_PUBLIC_PASSKEYS switch (src/lib/auth/passkeys.ts).
    { auth: { experimental: { passkey: true } } },
  );
}

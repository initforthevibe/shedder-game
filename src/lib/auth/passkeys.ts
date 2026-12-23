// Passkeys (owner's choice 2026-11-16: behind an on/off switch, because Supabase still calls
// them experimental). Switch: NEXT_PUBLIC_PASSKEYS=on in the Vercel env, plus passkey_enabled
// and the WebAuthn relying party (shithead.eu) in the Supabase auth settings. Off, no passkey
// key shows anywhere.

/** Whether the passkey keys are switched on for this build. */
export const PASSKEYS_ON = process.env.NEXT_PUBLIC_PASSKEYS === "on";

/** Whether this browser can do WebAuthn at all (checked in the browser, after mount). */
export function browserSupportsPasskeys(): boolean {
  return typeof window !== "undefined" && typeof window.PublicKeyCredential === "function";
}

/**
 * A passkey's label in the list: its own name, else "Passkey added <date>". Supabase names every new
 * passkey "Passkey", which says nothing, so that default also gets the date (several passkeys can
 * then be told apart).
 */
export function passkeyLabel(p: { friendly_name?: string; created_at: string }): string {
  const name = p.friendly_name?.trim();
  if (name && name.toLowerCase() !== "passkey") return name;
  const d = new Date(p.created_at);
  return Number.isNaN(d.getTime())
    ? "Passkey"
    : `Passkey added ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
}

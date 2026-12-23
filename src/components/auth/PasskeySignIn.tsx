"use client";

import { useEffect, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { AUTH_ERRORS } from "@/lib/auth/authErrors";
import { PASSKEYS_ON, browserSupportsPasskeys } from "@/lib/auth/passkeys";
import { createClient } from "@/lib/supabase/client";

/**
 * "Sign in with a passkey" on /login: one tap, no email. Shows only when the switch is on and the
 * browser can do WebAuthn (checked after mount, so the server render never shows it). A cancelled
 * prompt is silent; a failed one shows a fixed message.
 */
export function PasskeySignIn({ next }: { next: string }) {
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a browser capability, known only after mount
    setSupported(PASSKEYS_ON && browserSupportsPasskeys());
  }, []);

  if (!supported) return null;

  async function signIn() {
    setBusy(true);
    setError(false);
    const { data, error: failed } = await createClient().auth.signInWithPasskey();
    if (failed || !data?.session) {
      setBusy(false);
      // The player closing the prompt is not an error worth a red box.
      if (failed && !/abort|cancel|not allowed/i.test(failed.message)) setError(true);
      return;
    }
    window.location.assign(`/auth/after?next=${encodeURIComponent(next)}`);
  }

  return (
    <div className="mt-5">
      <div className="mb-5 flex items-center gap-3 font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/50">
        <span className="h-[3px] flex-1 rounded bg-ft-ink/15" />
        or
        <span className="h-[3px] flex-1 rounded bg-ft-ink/15" />
      </div>
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {AUTH_ERRORS.passkey_failed}
        </div>
      )}
      <PillButton variant="go" onClick={() => void signIn()} disabled={busy} aria-busy={busy} className="w-full">
        {busy ? "Checking..." : "Sign in with a passkey"}
      </PillButton>
    </div>
  );
}

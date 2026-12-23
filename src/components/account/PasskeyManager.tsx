"use client";

import { useCallback, useEffect, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { PASSKEYS_ON, browserSupportsPasskeys, passkeyLabel } from "@/lib/auth/passkeys";
import { createClient } from "@/lib/supabase/client";

type Passkey = { id: string; friendly_name?: string; created_at: string };

/**
 * The account page's passkeys: add one for this device, see them, remove one. Only when the
 * switch is on and the browser can do WebAuthn. Removing asks again in place (no browser dialog).
 */
export function PasskeyManager() {
  const [supported, setSupported] = useState(false);
  const [list, setList] = useState<Passkey[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: failed } = await createClient().auth.passkey.list();
    if (failed) setError("Could not load your passkeys.");
    else setList(data ?? []);
  }, []);

  useEffect(() => {
    const ok = PASSKEYS_ON && browserSupportsPasskeys();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a browser capability, known only after mount
    setSupported(ok);
    if (ok) void load();
  }, [load]);

  if (!supported) return null;

  async function add() {
    setBusy(true);
    setError(null);
    const { error: failed } = await createClient().auth.registerPasskey();
    setBusy(false);
    if (failed) {
      if (!/abort|cancel|not allowed/i.test(failed.message)) setError("Could not add the passkey. Try again.");
      return;
    }
    void load();
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    const { error: failed } = await createClient().auth.passkey.delete({ passkeyId: id });
    setBusy(false);
    setConfirmId(null);
    if (failed) setError("Could not remove the passkey. Try again.");
    else void load();
  }

  return (
    <div className="mt-5">
      <h3 className="font-ft-display text-[20px] font-normal leading-none">Passkeys</h3>
      <p className="mt-2 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
        Sign in with your face, fingerprint or phone lock. No email, no password.
      </p>
      {list && list.length > 0 && (
        <ul className="mt-3 space-y-2">
          {list.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-3 py-2">
              <span className="min-w-0 flex-1 font-ft-body text-[15px] font-bold">{passkeyLabel(p)}</span>
              {confirmId === p.id ? (
                <>
                  <PillButton variant="danger" size="sm" onClick={() => void remove(p.id)} disabled={busy}>
                    Yes, remove
                  </PillButton>
                  <PillButton variant="secondary" size="sm" onClick={() => setConfirmId(null)}>
                    Keep it
                  </PillButton>
                </>
              ) : (
                <PillButton variant="danger" size="sm" onClick={() => setConfirmId(p.id)}>
                  Remove
                </PillButton>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <div role="alert" className={`${ERROR_CLASS} mt-3`}>
          {error}
        </div>
      )}
      <PillButton variant="go" size="sm" onClick={() => void add()} disabled={busy} aria-busy={busy} className="mt-4">
        {busy ? "Waiting..." : "Add a passkey for this device"}
      </PillButton>
    </div>
  );
}

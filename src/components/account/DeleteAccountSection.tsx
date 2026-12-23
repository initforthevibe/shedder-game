"use client";

import { useId, useRef, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { ACCOUNT_DELETED_PATH, deleteAccountMessage } from "@/lib/auth/deleteAccount";
import { track } from "@/lib/analytics/track";

/**
 * The account page's "Delete account": a red key that expands in place to what goes and what
 * stays, then asks once more (same pattern as deleting a saved ruleset). One request at a time.
 */
export function DeleteAccountSection() {
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latch = useRef(false);

  async function confirmDelete() {
    if (latch.current) return;
    latch.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      if (res.ok) {
        track("account_deleted"); // anonymous, best effort before the page changes
        window.location.assign(ACCOUNT_DELETED_PATH);
        return; // keep the latch: the page is leaving
      }
      const json = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(deleteAccountMessage(json?.error));
    } catch {
      setError(deleteAccountMessage("network"));
    }
    latch.current = false;
    setBusy(false);
  }

  return (
    <section aria-labelledby={headingId} className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id={headingId} className="font-ft-display text-[26px] font-normal leading-none">
        Delete account
      </h2>
      {!open ? (
        <>
          <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
            Remove your account and your details from shithead.eu for good.
          </p>
          <PillButton variant="danger" size="sm" className="mt-4" onClick={() => setOpen(true)} aria-expanded={false}>
            Delete account
          </PillButton>
        </>
      ) : (
        <div className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/80">
          <p>
            This deletes your account, your name and picture, your email, your saved rulesets, your league
            memberships and your seats at tables. It cannot be undone.
          </p>
          <p className="mt-3">
            Games you played stay for the other players, and your results stay in their league tables, as
            &ldquo;Removed player&rdquo; with the default picture. Nothing there points back to you.
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5">
            <li>Rooms you host pass to the player who has been seated longest. If nobody else is seated, the room closes.</li>
            <li>
              Leagues you run pass to the member who has been in longest. If you are the only member, the league
              closes.
            </li>
          </ul>
          {error && (
            <div role="alert" className={`${ERROR_CLASS} mt-4`}>
              {error}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <PillButton variant="danger" size="sm" onClick={() => void confirmDelete()} disabled={busy} aria-busy={busy}>
              Yes, delete my account
            </PillButton>
            <PillButton variant="secondary" size="sm" onClick={() => { setOpen(false); setError(null); }} disabled={busy}>
              Cancel
            </PillButton>
          </div>
        </div>
      )}
    </section>
  );
}

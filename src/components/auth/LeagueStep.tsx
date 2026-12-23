"use client";

import { useRef, useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";
import { finishOnboarding } from "@/app/welcome/actions";
import { INVITE_CODE_LENGTH, capKindOf, leagueErrorMessage, normaliseInviteCode, readJson } from "@/lib/leagues/view";

/**
 * Step 4 body. Joining calls the existing POST /api/leagues/join (same origin, cookies
 * included) so its rules stay in one place, then submits finishOnboarding.
 */
export function LeagueStep({ next }: { next: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const finishRef = useRef<HTMLFormElement>(null);

  async function join(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (joining) return;
    setError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/leagues/join", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normaliseInviteCode(code) }),
      });
      if (res.ok) {
        finishRef.current?.requestSubmit();
        return;
      }
      const cap = res.status === 409 ? capKindOf(await readJson(res)) : null;
      setError(leagueErrorMessage("joinCode", res.status, cap));
    } catch {
      setError("Could not reach the server. Try again");
    }
    setJoining(false);
  }

  return (
    <div>
      <form ref={finishRef} action={finishOnboarding} className="hidden">
        <input type="hidden" name="next" value={next} />
      </form>

      <form onSubmit={join} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className={ERROR_CLASS}>
            {error}
          </div>
        )}
        <div>
          <label htmlFor="league_code" className={LABEL_CLASS}>
            League code
          </label>
          <input
            id="league_code"
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className={INPUT_CLASS}
          />
        </div>
        <PillButton type="submit" disabled={joining || normaliseInviteCode(code).length !== INVITE_CODE_LENGTH} aria-busy={joining} className="w-full">
          {joining ? "Joining..." : "Join with a code"}
        </PillButton>
      </form>

      <div className="mt-6 flex flex-col gap-4 border-t-[3px] border-ft-ink/15 pt-6">
        <form action={finishOnboarding}>
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="destination" value="league" />
          <PillButton type="submit" variant="secondary" className="w-full">
            Start a league
          </PillButton>
        </form>
        <form action={finishOnboarding}>
          <input type="hidden" name="next" value={next} />
          <PillButton type="submit" variant="secondary" size="sm" className="w-full">
            Skip for now
          </PillButton>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS } from "@/components/auth/fields";
import { capKindOf, leagueErrorMessage, readJson } from "@/lib/leagues/view";

/** The "Join league" key on a shared league link; posts the code to the existing join route. */
export function JoinLeagueLink({ code }: { code: string }) {
  const router = useRouter();
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    if (joining) return;
    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/leagues/join", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (res.ok) {
        const json = (await readJson(res)) as { id?: unknown } | null;
        if (json && typeof json.id === "string") {
          router.push(`/leagues/${json.id}`);
          return;
        }
        router.push("/leagues");
        return;
      }
      const cap = res.status === 409 ? capKindOf(await readJson(res)) : null;
      setError(leagueErrorMessage("joinCode", res.status, cap));
    } catch {
      setError(leagueErrorMessage("joinCode", "network"));
    }
    setJoining(false);
  }

  return (
    <div>
      {error && (
        <div role="alert" className={ERROR_CLASS}>
          {error}
        </div>
      )}
      <PillButton size="lg" onClick={() => void join()} disabled={joining} aria-busy={joining} className="w-full">
        {joining ? "Joining..." : "Join league"}
      </PillButton>
    </div>
  );
}

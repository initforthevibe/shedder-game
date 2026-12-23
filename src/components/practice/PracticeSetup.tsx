"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import GameConfigControls, {
  RadioCards,
  type GameConfigState,
} from "@/components/play/GameConfigControls";
import { OpponentsIcon } from "@/components/play/setupIcons";
import {
  DEFAULT_PRACTICE_OPPONENTS,
  PRACTICE_OPPONENT_OPTIONS,
  type PracticeOpponents,
} from "@/lib/game/practiceBots";
import { AuthCard } from "@/components/auth/AuthCard";
import { DEFAULT_GAME_CONFIG, loadCustom, pickRuleset, rulesetTouched, type CustomRuleset } from "@/lib/game/customRuleset";
import { usePreferredStart, useSavedRulesets } from "@/lib/game/useSavedRulesets";
import { PillButton } from "@/components/ui/PillButton";

const DEFAULT_CONFIG: GameConfigState = DEFAULT_GAME_CONFIG;

/** The Opponents cards (DEV-1257). Radio values are strings; the page gets the number. */
const OPPONENT_CARDS: Record<PracticeOpponents, { label: string; hint: string }> = {
  1: { label: "1 bot", hint: "A duel: just you and one bot." },
  2: { label: "2 bots", hint: "Three at the table." },
  3: { label: "3 bots", hint: "A full table of four." },
};

export default function PracticeSetup({
  onStart,
  initialOpponents = DEFAULT_PRACTICE_OPPONENTS,
  defaultHouseRulesOpen,
  initialRulesetId,
}: {
  onStart: (config: GameConfigState, opponents: PracticeOpponents) => void;
  /** The count picked last time this sitting (Quit comes back here). */
  initialOpponents?: PracticeOpponents;
  /** The style guide shows the house-rule list open. */
  defaultHouseRulesOpen?: boolean;
  /** DEV-1282: a share link's ruleset id; read once from the public route, a failure leaves the normal setup. */
  initialRulesetId?: string;
}) {
  const [value, setValue] = useState<GameConfigState>(DEFAULT_CONFIG);
  const [opponents, setOpponents] = useState<PracticeOpponents>(initialOpponents);
  // DEV-1164: a signed-in player's saved rulesets (read only) and preferred ruleset. Signed out, no
  // request; the deal never waits for the answer (the cached preference shows at once).
  const { onList, markTouched } = usePreferredStart(setValue);
  // A shared ruleset counts as the player's choice (the preferred one no longer applies); marked before
  // the saved list is read, loaded once when the public read answers.
  useEffect(() => {
    if (!initialRulesetId) return;
    markTouched();
    let cancelled = false;
    fetch(`/api/rulesets/published/${encodeURIComponent(initialRulesetId)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ ruleset?: CustomRuleset }>) : null))
      .then((body) => {
        if (cancelled || !body?.ruleset) return;
        const ruleset = body.ruleset;
        setValue((s) => loadCustom(pickRuleset(s, "custom"), ruleset, null));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [initialRulesetId, markTouched]);
  const savedRulesets = useSavedRulesets({ practice: true, onList });
  const change = (next: GameConfigState) => {
    if (rulesetTouched(value, next)) markTouched();
    setValue(next);
  };

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onStart(value, opponents);
  }

  return (
    <AuthCard
      wide
      title="Practice"
      lede="Solo against one to three bots. No account needed, no ranking affected."
    >
      <form onSubmit={handleSubmit}>
        <div className="mb-6">
          <RadioCards
            legend="Opponents"
            icon={<OpponentsIcon />}
            value={String(opponents)}
            options={PRACTICE_OPPONENT_OPTIONS.map((n) => ({ value: String(n), ...OPPONENT_CARDS[n] }))}
            onSelect={(next) => setOpponents(Number(next) as PracticeOpponents)}
          />
        </div>
        <GameConfigControls value={value} onChange={change} defaultHouseRulesOpen={defaultHouseRulesOpen} savedRulesets={savedRulesets} />
        <PillButton type="submit" size="lg" className="mt-6 w-full">
          Deal me in
        </PillButton>
      </form>
      <p className="mb-0 mt-5 text-center text-[16px] font-bold">
        Want a challenge?{" "}
        <Link href="/journey" className="underline decoration-2 underline-offset-2">
          Play Story Mode
        </Link>{" "}
        <span className="font-medium text-ft-ink/70">(free account)</span>
      </p>
    </AuthCard>
  );
}

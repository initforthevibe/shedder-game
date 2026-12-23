"use client";

import { useId } from "react";
import { POWER_IDS, POWER_RANKS } from "@/engine";
import type { PowerId, Rank } from "@/engine";
import {
  JOKER_COUNTS,
  POWER_INFO,
  assignPower,
  startingRank,
  type CustomRuleset,
} from "@/lib/game/customRuleset";

const SELECT_CLASS =
  "h-11 w-[84px] flex-none cursor-pointer rounded-[12px] border-[3px] border-ft-ink bg-ft-face px-2 font-ft-display text-[18px] text-ft-ink focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ft-blue";

/**
 * The Custom ruleset editor (on the setup's cream card): which card carries each power (one power
 * per card: picking a card another power has swaps them), how many jokers, and the starting card,
 * which follows the powers live. Stealing is a house rule, not part of this editor. Works from 320px wide.
 */
export function CustomRulesetEditor({
  value,
  onChange,
}: {
  value: CustomRuleset;
  onChange: (next: CustomRuleset) => void;
}) {
  const id = useId();
  const start = startingRank(value.powers);

  return (
    <div className="space-y-5 rounded-[18px] border-[3px] border-ft-ink bg-ft-cream/60 p-3.5 min-[400px]:p-4">
      <fieldset className="min-w-0 border-0 p-0">
        <legend className="mb-1 p-0 font-ft-display text-[20px] text-ft-ink">Powers</legend>
        <p className="mb-2 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
          Put each power on a card, or turn it off. One power per card: picking a card that has one swaps them.
        </p>
        <ul className="divide-y-2 divide-ft-ink/10">
          {POWER_IDS.map((p: PowerId) => {
            const selectId = `${id}-${p}`;
            return (
              <li key={p} className="flex items-center gap-3 py-2">
                <label htmlFor={selectId} className="min-w-0 flex-1">
                  <span className="block font-ft-display text-[18px] leading-tight text-ft-ink">{POWER_INFO[p].name}</span>
                  <span className="block font-ft-body text-[14px] font-medium leading-snug text-ft-ink/75">{POWER_INFO[p].does}</span>
                </label>
                <select
                  id={selectId}
                  value={value.powers[p] ?? ""}
                  onChange={(e) => {
                    const rank = e.target.value === "" ? null : (e.target.value as Rank);
                    onChange({ ...value, powers: assignPower(value.powers, p, rank) });
                  }}
                  className={SELECT_CLASS}
                >
                  <option value="">Off</option>
                  {POWER_RANKS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 rounded-[12px] border-[3px] border-ft-ink bg-ft-face px-3 py-2 font-ft-body text-[15px] font-bold leading-snug text-ft-ink" aria-live="polite">
          {start
            ? `Starting card: the lowest ${start} (lowest card without a power; Clubs before Diamonds, Hearts, Spades).`
            : "Every card has a power: turn one off so someone can start."}
        </p>
      </fieldset>

      <fieldset className="min-w-0 border-0 p-0">
        <legend className="mb-1 p-0 font-ft-display text-[20px] text-ft-ink">Jokers</legend>
        <p className="mb-2 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">
          A joker starts a stand-off; four jokers on the pile burn it.
        </p>
        <div role="group" aria-label="Number of jokers" className="ft-slab ft-press-sm mb-[3px] flex rounded-full border-[3px] border-ft-ink bg-ft-cream">
          {JOKER_COUNTS.map((n, i) => {
            const on = value.jokers === n;
            return (
              <button
                key={n}
                type="button"
                aria-pressed={on}
                onClick={() => onChange({ ...value, jokers: n })}
                className={`ft-press-seg relative min-h-[44px] flex-1 cursor-pointer px-1 font-ft-display text-[17px] text-ft-ink outline-none focus-visible:z-[1] focus-visible:shadow-[inset_0_0_0_3px_#1a1340]! ${
                  i === 0 ? "rounded-l-full" : i === JOKER_COUNTS.length - 1 ? "rounded-r-full border-l-2 border-ft-ink" : "border-l-2 border-ft-ink"
                } ${on ? "bg-ft-gold" : "bg-ft-cream"}`}
              >
                {n}
              </button>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}

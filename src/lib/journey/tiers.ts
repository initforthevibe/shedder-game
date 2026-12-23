import { DEFAULT_RANK, type PowerId, type PowerMap, type RuleConfig } from "@/engine";
import { difficultyFor, hardness, type Star, STARS } from "./difficulty";
import { withDecks, withoutRanks, formatOf } from "./format";
import { levelById, type JourneyLevel } from "./levels";

export { difficultyFor, hardness, STARS, type Star };

/**
 * The three star tiers of a level (spec: "Stars: three difficulty tiers per level"). Stars are
 * difficulty, not finishing places.
 *
 *   star 1  the level's base ruleset, bots with the level's mild dials
 *   star 2  base + the Table lock house rule (`prison.tableLock`: only valid table-top plays)
 *   star 3  base + Table lock + Expert (`prison.noSafetyNet`: any card may be played, a wrong one
 *           eats the pile) + ONE card power changed by the table below (road levels only: a boss
 *           level, `level.boss`, keeps its full ruleset, DEV-1165)
 *
 * The star 3 power change is a fixed table per ROAD level (a boss level never reads it: bosses skip
 * the tweak, owner decision 2026-11-30, so there are no boss entries), written down here so it is
 * deterministic and reviewable (one power per rank, so a power added needs its rank free, a power
 * removed leaves that rank plain). Only supported `RuleConfig` fields are touched: `powers`. The rule
 * behind the table, from measuring what each change does against the star 3 bots (notes doc):
 * Standard-based levels GIVE Reverse on the Queen (the bots turn the table to hit you; it is the
 * strongest single change), Advanced-based levels REMOVE a wild card (Reset on the 2 on the level
 * marked: 7), which leaves the table with fewer ways out.
 *
 *   level  change
 *   1      give Reverse on Q
 *   2      give Reverse on Q
 *   3      give Reverse on Q
 *   4      give Reverse on Q
 *   7      remove Reset (2)
 */
export type PowerTweak = { give: PowerId } | { remove: PowerId };

export const STAR3_TWEAK: Record<number, PowerTweak> = {
  1: { give: "reverse" },
  2: { give: "reverse" },
  3: { give: "reverse" },
  4: { give: "reverse" },
  7: { remove: "reset" },
};

function tweakPowers(powers: PowerMap, tweak: PowerTweak): PowerMap {
  const out: PowerMap = { ...powers };
  if ("remove" in tweak) {
    delete out[tweak.remove];
    return out;
  }
  const rank = DEFAULT_RANK[tweak.give];
  const taken = Object.values(out).includes(rank);
  // A power the level already has, or whose rank is taken, is left as it is (never two powers on a rank).
  if (out[tweak.give] === undefined && !taken) out[tweak.give] = rank;
  return out;
}

/** The ruleset of a level at a star. Level or star out of range gives null. */
export function ruleSetFor(level: number, star: Star): RuleConfig | null {
  const lv = levelById(level);
  if (!lv) return null;
  return ruleSetForLevel(lv, star);
}

/**
 * The same for a level object (DEV-714: also levels that are not on the road, such as test data).
 * The level's format sets the deck count (`withDecks`, journey only); a one-deck level's ruleset is
 * exactly what it was. The star 3 change is `STAR3_TWEAK[id]`, else the level's own `star3`, else
 * none.
 */
export function ruleSetForLevel(lv: JourneyLevel, star: Star): RuleConfig | null {
  if (!STARS.includes(star)) return null;
  const decks = formatOf(lv).decks;
  const without = lv.deck?.without ?? [];
  const base = lv.base;
  // The deck (decks and removed ranks) applies at every star.
  const deck = (c: RuleConfig) => withoutRanks(withDecks(c, decks), without);
  if (star === 1) return deck(base);
  const prison = { ...base.prison, tableLock: true };
  if (star === 2) return deck({ ...base, prison });
  const basePowers = base.powers ?? {};
  // A boss fight keeps its full ruleset at star 3 (DEV-1165, owner): Expert and the table lock still
  // apply, the power tweak does not. Road levels are unchanged.
  const tweak = lv.boss ? undefined : (STAR3_TWEAK[lv.id] ?? lv.star3);
  return deck({
    ...base,
    powers: tweak ? tweakPowers(basePowers, tweak) : { ...basePowers },
    prison: { ...prison, noSafetyNet: true },
  });
}

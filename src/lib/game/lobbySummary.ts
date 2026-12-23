import { tableLocked } from "@/engine";
import { PRISON_RULE_KEY } from "./config";
import { STEALING_RULE } from "@/../content/rules";
import { RULESET_NAME, cleanRulesetName, rulesetChoiceOf, stealingOf, type RulesetChoice } from "./customRuleset";
import { HOUSE_RULE_KEYS_HIDDEN, tableLevel, type TableLevel } from "./tableLevel";

/** The parts of a stored room ruleset the lobby reads (the full engine config is a superset). */
export interface LobbyRuleset {
  tableTricks?: boolean;
  timers?: { turnMs?: number };
  prison?: object;
  cards?: object;
  powers?: object;
  jokers?: number;
  deckCount?: number;
  /** The saved ruleset's name, when the table was set up from one. */
  name?: unknown;
}

export interface LobbySummary {
  level: TableLevel;
  ruleset: RulesetChoice;
  /** The ruleset chip: a saved ruleset's name, else "Standard rules", "Advanced rules" or "Custom rules". */
  rulesetLabel: string;
  turnLabel: string;
  /** Titles of the house rules that are on (never the table level). */
  houseRules: string[];
}

const TITLE_BY_KEY: Record<string, string> = Object.fromEntries(
  Object.entries(PRISON_RULE_KEY).map(([title, key]) => [key, title]),
);

/** What the lobby's settings summary shows for a room's ruleset. */
export function lobbySummary(ruleset: LobbyRuleset | null | undefined): LobbySummary {
  const turnMs = ruleset?.timers?.turnMs ?? 60000;
  const choice = rulesetChoiceOf(ruleset as Parameters<typeof rulesetChoiceOf>[0]);
  const name = typeof ruleset?.name === "string" ? cleanRulesetName(ruleset.name) : "";
  return {
    level: tableLevel(ruleset),
    ruleset: choice,
    rulesetLabel: name || `${RULESET_NAME[choice]} rules`,
    turnLabel: turnMs === 0 ? "No limit" : `${turnMs / 1000}s turns`,
    houseRules: [
      // Stealing (the house rule kept in `cards`) leads the list, as it does in the setup.
      ...(stealingOf((ruleset?.cards ?? {}) as { fourKindSteal?: boolean; counterEight?: boolean }) ? [STEALING_RULE.title] : []),
      ...(ruleset?.tableTricks ? ["Tricks"] : []),
      ...Object.entries(ruleset?.prison ?? {})
        // The two table-lock keys are read through tableLocked below (a stored legacy table has only
        // the old looseTableau switch, with the opposite meaning).
        .filter(([k, on]) => on === true && !HOUSE_RULE_KEYS_HIDDEN.includes(k) && k !== "tableLock" && k !== "looseTableau")
        .map(([k]) => TITLE_BY_KEY[k] ?? k),
      ...(ruleset?.prison && tableLocked({ prison: ruleset.prison as { tableLock?: boolean; looseTableau?: boolean } }) ? [TITLE_BY_KEY.tableLock] : []),
    ],
  };
}

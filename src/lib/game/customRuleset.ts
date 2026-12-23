import {
  JOKER_COUNTS,
  NATURAL_VALUE,
  POWER_IDS,
  POWER_RANKS,
  advancedConfig,
  jokerCount,
  powersOf,
  rulesetProblem,
  standardConfig,
} from "@/engine";
import type { PowerId, PowerMap, Rank, RuleConfig } from "@/engine";
import type { RoomConfigInput } from "./config";
import { applyHouse, houseFromForm, houseLine, houseShapeProblem, sameHouse, toStoredHouse, type RulesetHouse } from "./rulesetHouse";
import { withTableLevel, type TableLevel } from "./tableLevel";

/**
 * The setup's ruleset choice and the Custom editor's pure parts (spec:
 * docs/superpowers/specs/2026-11-15-custom-rulesets-design.md, phase 2).
 * `RulesetChoice` names a stored table (chips, analytics); the setup itself offers Standard,
 * Custom and Saved (`SetupChoice`, DEV-1003, DEV-1164).
 */
export type RulesetChoice = "standard" | "advanced" | "custom";

/**
 * What the setup offers: Standard, Custom (made on the spot) or Saved (one of your saved rulesets,
 * DEV-1164; offered only when you have one). Stealing is a house rule stored in `cards`.
 */
export type SetupChoice = "standard" | "custom" | "saved";

/** What the Custom editor edits: where each power sits, the joker count and the two extras. */
export interface CustomRuleset {
  powers: PowerMap;
  jokers: number;
  fourKindSteal: boolean;
  counterEight: boolean;
  /** House rules and starting level the ruleset carries (DEV-1282); absent on older rulesets. */
  house?: RulesetHouse;
}

/** Each power's name and one line on what it does, in the setup and rules order. */
export const POWER_INFO: Record<PowerId, { name: string; does: string }> = {
  reset: { name: "Reset", does: "Plays on anything; the next player may play anything" },
  mirror: { name: "Mirror", does: "Copies the card beneath it" },
  under: { name: "Lower-than", does: "The next player plays that rank or lower" },
  burn: { name: "Burn", does: "Burns the pile; you go again" },
  skip: { name: "Skip", does: "Skips the next player, one per card" },
  reverse: { name: "Reverse", does: "Flips the direction of play" },
  nominate: { name: "Nominate", does: "You name who answers next" },
};

/** The Standard and Advanced tables, as an editable custom ruleset (the editor starts from one). */
export function presetRuleset(preset: "standard" | "advanced"): CustomRuleset {
  const c = preset === "advanced" ? advancedConfig(1) : standardConfig(1);
  return {
    powers: { ...powersOf(c) },
    jokers: jokerCount(c),
    fourKindSteal: c.cards.fourKindSteal,
    counterEight: c.cards.counterEight,
  };
}

/**
 * Puts `power` on `rank` (or takes it off with null), keeping one power per rank: when another
 * power already sits on that rank, the two swap (the other one moves to this power's old rank, or
 * goes off when this one had none). Pure: returns a new map.
 */
export function assignPower(powers: PowerMap, power: PowerId, rank: Rank | null): PowerMap {
  const next: PowerMap = { ...powers };
  const old = powers[power];
  if (rank === null) {
    delete next[power];
    return next;
  }
  const holder = POWER_IDS.find((p) => p !== power && powers[p] === rank);
  next[power] = rank;
  if (holder) {
    if (old) next[holder] = old;
    else delete next[holder];
  }
  return next;
}

/**
 * The starting card: the lowest rank without a power (the player holding it starts, ties by suit).
 * Null when every rank has a power (not possible with seven powers on thirteen ranks).
 */
export function startingRank(powers: PowerMap): Rank | null {
  const taken = new Set(Object.values(powers));
  const plain = POWER_RANKS.filter((r) => !taken.has(r));
  if (plain.length === 0) return null;
  return plain.reduce((lo, r) => (NATURAL_VALUE[r as keyof typeof NATURAL_VALUE] < NATURAL_VALUE[lo as keyof typeof NATURAL_VALUE] ? r : lo));
}

function samePowers(a: PowerMap, b: PowerMap): boolean {
  return POWER_IDS.every((p) => a[p] === b[p]);
}

/** Which of the three a stored table ruleset is: Standard, Advanced, or Custom (anything else). */
export function rulesetChoiceOf(config: Pick<RuleConfig, "cards" | "powers" | "jokers" | "deckCount"> | null | undefined): RulesetChoice {
  if (!config?.cards) return "standard";
  const c = config as RuleConfig;
  // DEV-1003: the steal flags are a house rule now, so only powers and jokers pick the preset.
  const powers = powersOf(c);
  const jokers = jokerCount(c);
  for (const preset of ["standard", "advanced"] as const) {
    const p = presetRuleset(preset);
    if (samePowers(powers, p.powers) && jokers === p.jokers) {
      return preset;
    }
  }
  return "custom";
}

export const RULESET_NAME: Record<RulesetChoice, string> = {
  standard: "Standard",
  advanced: "Advanced",
  custom: "Custom",
};

export { JOKER_COUNTS };

/** Whether a table's steal flags say Stealing is on (either flag counts: old rooms kept them apart). */
export function stealingOf(r: { fourKindSteal?: boolean; counterEight?: boolean }): boolean {
  return r.fourKindSteal === true || r.counterEight === true;
}

/**
 * A Custom table with Stealing set: both steal flags follow the switch. Counter-eight is kept as
 * the switch says even without a Skip card (so adding Skip later turns it on); every send and save
 * strips it without Skip (`toStoredRuleset`).
 */
export function withStealing(custom: CustomRuleset, on: boolean): CustomRuleset {
  return { ...custom, fourKindSteal: on, counterEight: on };
}

/**
 * The room request for a setup choice. Both send the Standard preset: Standard as is, Custom with
 * its own powers and jokers (the server checks them, `customRulesetProblem`). Stealing (the house
 * rule) sets the `cards` flags; counter-eight is only on when some rank carries Skip. A Custom
 * table whose own flags already say what the switch says sends them as they are.
 */
export function rulesetInput(
  choice: SetupChoice,
  custom: CustomRuleset,
  stealing: boolean,
): Pick<RoomConfigInput, "preset" | "powers" | "jokers" | "cards"> {
  if (choice === "standard") return { preset: "basic", cards: { fourKindSteal: stealing, counterEight: false } };
  // A table whose own flags already agree with the switch keeps them: an old room with only one of
  // the two steal flags on must not gain the other after an unrelated edit (DEV-1003 anti-goal).
  const own = toStoredRuleset(custom);
  const c = stealingOf(own) === stealing ? own : toStoredRuleset(withStealing(custom, stealing));
  return {
    preset: "basic",
    powers: { ...custom.powers },
    jokers: custom.jokers,
    cards: { fourKindSteal: c.fourKindSteal, counterEight: c.counterEight },
  };
}

/** The setup form's state: shared by /play, the practice setup and the style guide. */
export interface GameConfigState {
  tableTricks?: boolean;
  ruleset: SetupChoice;
  /** The Custom editor's table; null until Custom is first picked (it then starts from the preset shown). */
  custom: CustomRuleset | null;
  /**
   * With ruleset "saved": the saved ruleset chosen (its table is in `custom`). Null otherwise: any
   * edit or a Stealing change makes the table an unsaved Custom one, without a name. `packaged` is
   * true when that saved ruleset carries a house (DEV-1282): a house-rule edit then also makes it
   * an unsaved copy, while a level change keeps it.
   */
  saved: { id: string; name: string; packaged?: boolean } | null;
  /** The Stealing house rule (four-of-a-kind steal and counter-eight); off by default. */
  stealing: boolean;
  /** What Standard / Custom held before Saved was picked: restored when the player leaves Saved. */
  beforeSaved?: { custom: CustomRuleset | null; stealing: boolean; prison?: Record<string, boolean> } | null;
  /** The saved ruleset picked last, so Saved reopens on it. */
  lastSavedId?: string | null;
  turnSeconds: number;
  prison: Record<string, boolean>;
}

export const DEFAULT_GAME_CONFIG: GameConfigState = { ruleset: "standard", custom: null, saved: null, stealing: false, turnSeconds: 0, prison: {} };

/** The fields of a setup form the Stealing and load helpers touch (the /play state and the league form). */
interface StealingForm {
  ruleset?: SetupChoice;
  custom: CustomRuleset | null;
  saved: { id: string; name: string; packaged?: boolean } | null;
  /** The house-rule switches; a packaged ruleset sets them (DEV-1282). */
  prison?: Record<string, boolean>;
  stealing: boolean;
  /** What Standard / Custom held before Saved was picked: restored when the player leaves Saved (DEV-1164). */
  beforeSaved?: { custom: CustomRuleset | null; stealing: boolean; prison?: Record<string, boolean> } | null;
  /** The saved ruleset picked last, so Saved reopens on it. */
  lastSavedId?: string | null;
}

/**
 * A stored table as the editor holds it, with the Stealing switch it implies. Stealing is read from
 * what the table plays (counter-eight counts only with a Skip card). Without a Skip card the stored
 * counter-eight is always off, so the editor sets it to the switch: adding Skip later then turns
 * counter-skip on with Stealing, as on a new table. Sending it unchanged sends the same table
 * (`toStoredRuleset` strips counter-eight again without Skip).
 */
function editorTable(table: CustomRuleset): { custom: CustomRuleset; stealing: boolean } {
  const played = toStoredRuleset(table);
  const stealing = stealingOf(played);
  return { custom: played.powers.skip !== undefined ? played : { ...played, counterEight: stealing }, stealing };
}

/**
 * Switches Stealing, on the Custom table too (both steal flags follow the switch; counter-eight
 * only with a Skip card). A loaded saved ruleset carries its own flags and the server ignores sent
 * `cards` for it, so the change makes the table an unsaved one (a Saved choice becomes Custom with
 * the same cards).
 */
export function setStealing<T extends StealingForm>(state: T, on: boolean): T {
  const next = { ...state, stealing: on, saved: null, custom: state.custom ? withStealing(state.custom, on) : state.custom };
  return state.ruleset === "saved" ? { ...next, ruleset: "custom", beforeSaved: null } : next;
}

/**
 * Picks Standard, Custom or Saved. Custom starts from Standard the first time it is picked, with its
 * steal flags set to the Stealing switch; a table already made is kept, as an unsaved copy when it
 * Leaving Saved for Standard or Custom brings back what they held before Saved was picked (so a
 * Custom draft, the Stealing switch and the house rules and level are never changed by a look at Saved; `editCopy` keeps the
 * saved table instead). Saved reopens on the ruleset picked last, else the preferred one, else the
 * first of `list`; with an empty list nothing changes (the card is not offered).
 */
export function pickRuleset<T extends StealingForm & { ruleset: SetupChoice }>(
  state: T,
  next: SetupChoice,
  list: SavedRuleset[] = [],
): T {
  if (next === "saved") {
    if (state.ruleset === "saved" && state.saved) return state;
    const pick = list.find((r) => r.id === state.lastSavedId) ?? preferredOf(list) ?? list[0];
    return pick ? pickSaved(state, pick) : state;
  }
  const base =
    state.ruleset === "saved" && state.beforeSaved
      ? {
          ...state,
          custom: state.beforeSaved.custom,
          stealing: state.beforeSaved.stealing,
          ...(state.beforeSaved.prison ? { prison: state.beforeSaved.prison } : {}),
        }
      : state;
  const custom = next === "custom" && base.custom === null ? withStealing(presetRuleset("standard"), base.stealing) : base.custom;
  return { ...base, ruleset: next, custom, saved: null, beforeSaved: null };
}

/** Chooses one saved ruleset: the Saved card with its table and name; Stealing follows its flags. */
export function pickSaved<T extends StealingForm & { ruleset: SetupChoice }>(state: T, saved: SavedRuleset): T {
  const beforeSaved = state.ruleset === "saved" ? (state.beforeSaved ?? null) : { custom: state.custom, stealing: state.stealing, ...(state.prison ? { prison: state.prison } : {}) };
  return {
    ...loadCustom(state, saved.ruleset, { id: saved.id, name: saved.name }),
    ruleset: "saved",
    beforeSaved,
    lastSavedId: saved.id,
  };
}

/** "Edit a copy": the chosen saved table as an unsaved Custom one (no id, no name). */
export function editCopy<T extends StealingForm & { ruleset: SetupChoice }>(state: T): T {
  return { ...state, ruleset: "custom", saved: null, beforeSaved: null };
}

/**
 * Keeps a Saved choice honest when the account's full list arrives (DEV-1164): a chosen saved
 * ruleset that is no longer there (deleted elsewhere) becomes an unsaved copy of the same table, so
 * nothing ever sends a gone id. Applies even after the player touched the choice.
 */
export function dropMissingSaved<T extends StealingForm & { ruleset: SetupChoice }>(state: T, list: readonly SavedRuleset[]): T {
  if (state.ruleset !== "saved" || !state.saved) return state;
  const id = state.saved.id;
  return list.some((r) => r.id === id) ? state : editCopy(state);
}

/** The saved ruleset marked preferred, or null (the preference is then Standard). */
export function preferredOf(list: readonly SavedRuleset[]): SavedRuleset | null {
  return list.find((r) => r.preferred === true) ?? null;
}

/**
 * A setup opened on the player's preferred ruleset (DEV-1164): Saved with the preferred one, or back
 * to Standard when an earlier guess (the device cache) picked a ruleset that is no longer preferred.
 * Table level, timer and house rules are left alone. Apply only while the player has not touched the
 * ruleset choice (`rulesetTouched`).
 */
export function withPreferred<T extends StealingForm & { ruleset: SetupChoice }>(state: T, list: readonly SavedRuleset[]): T {
  const preferred = preferredOf(list);
  if (preferred) {
    return state.ruleset === "saved" && state.saved?.id === preferred.id ? state : pickSaved(state, preferred);
  }
  return state.ruleset === "saved" ? pickRuleset(state, "standard") : state;
}

/** Whether a setup change touched the ruleset choice (then a late preference no longer applies). */
export function rulesetTouched(
  prev: Pick<StealingForm, "custom" | "saved" | "stealing"> & { ruleset: SetupChoice },
  next: Pick<StealingForm, "custom" | "saved" | "stealing"> & { ruleset: SetupChoice },
): boolean {
  return prev.ruleset !== next.ruleset || prev.saved?.id !== next.saved?.id || prev.custom !== next.custom || prev.stealing !== next.stealing;
}

/** The saved ruleset id a setup sends: only for a saved ruleset chosen unchanged. */
export function savedRulesetIdOf(state: { ruleset: SetupChoice; saved: { id: string } | null }): string | undefined {
  return state.ruleset === "saved" && state.saved ? state.saved.id : undefined;
}

/** Loads a Custom table (from the editor, a saved ruleset or the marketplace); Stealing follows its flags. */
export function loadCustom<T extends StealingForm>(
  state: T,
  custom: CustomRuleset,
  saved: { id: string; name: string } | null,
): T {
  const house = custom.house;
  return {
    ...state,
    ...editorTable(custom),
    saved: saved ? { ...saved, packaged: !!house } : null,
    ...(house ? { prison: applyHouse(state.prison ?? {}, house) } : {}),
  };
}

/**
 * Flips a house-rule switch. A packaged saved ruleset carries its own house and the server plays
 * that, so the change makes the table an unsaved Custom one (as `editCopy` does); an old saved
 * ruleset has no house and stays saved.
 */
export function setHouseRule<T extends { saved: { packaged?: boolean } | null; prison: Record<string, boolean>; ruleset?: SetupChoice; beforeSaved?: unknown }>(
  state: T,
  key: string,
  on: boolean,
): T {
  const next = { ...state, prison: { ...state.prison, [key]: on } };
  return state.saved?.packaged ? { ...next, ruleset: "custom" as const, saved: null, beforeSaved: null } : next;
}

/** Sets the table level (Beginner / Expert). Never touches `saved`: the level does not unsave a package. */
export function setLevel<T extends { prison: Record<string, boolean> }>(state: T, level: TableLevel): T {
  return { ...state, prison: withTableLevel(state.prison, level) };
}

/** The whole package of a setup state: the Custom table with Stealing, plus the house rules and level. */
export function packageOf(state: Pick<GameConfigState, "custom" | "stealing" | "prison">): CustomRuleset {
  const table = withStealing(state.custom ?? presetRuleset("standard"), state.stealing);
  return toStoredRuleset({ ...table, house: houseFromForm(state.prison) });
}

/**
 * The room request (and the practice table) for a setup state. A saved ruleset chosen unchanged also
 * sends its id: the server then plays that saved ruleset, under its name. Practice has no server:
 * the name rides along so the local table shows it too.
 */
export function configInput(state: GameConfigState): RoomConfigInput & { savedRulesetId?: string } {
  const savedRulesetId = savedRulesetIdOf(state);
  return {
    ...rulesetInput(state.ruleset, state.custom ?? presetRuleset("standard"), state.stealing),
    ...(savedRulesetId && state.saved ? { savedRulesetId, name: state.saved.name } : {}),
    deckCount: 1,
    turnSeconds: state.turnSeconds,
    ...(state.tableTricks ? { tableTricks: true } : {}),
    prison: state.prison,
  };
}

/**
 * The setup state that describes a room's stored ruleset: the lobby's table editor opens on it
 * (DEV-566). A table made from a saved ruleset opens as an unsaved Custom one (`saved` null): its
 * saved id is not stored in the room, and an edit is written without the display name. An old
 * Advanced room opens as Custom with the Advanced cards.
 */
export function configStateOf(
  ruleset: (Pick<RuleConfig, "cards" | "powers" | "jokers" | "deckCount"> & {
    tableTricks?: boolean;
    timers?: { turnMs?: number };
    prison?: object;
  }) | null | undefined,
): GameConfigState {
  if (!ruleset?.cards) return { ...DEFAULT_GAME_CONFIG, stealing: false, turnSeconds: 60 };
  const c = ruleset as RuleConfig;
  const { custom, stealing } = editorTable({
    powers: { ...powersOf(c) },
    jokers: jokerCount(c),
    fourKindSteal: c.cards.fourKindSteal === true,
    counterEight: c.cards.counterEight === true,
  });
  return {
    ruleset: rulesetChoiceOf(c) === "standard" ? "standard" : "custom",
    custom,
    saved: null,
    stealing,
    ...(ruleset.tableTricks ? { tableTricks: true } : {}),
    turnSeconds: Math.round((ruleset.timers?.turnMs ?? 60000) / 1000),
    prison: Object.fromEntries(
      Object.entries(ruleset.prison ?? {}).filter((e): e is [string, boolean] => typeof e[1] === "boolean"),
    ),
  };
}

// ---------------------------------------------------------------------------------------------
// Saved rulesets (phase 3): a player's own named Custom tables, in the saved_rulesets table.
// ---------------------------------------------------------------------------------------------

/** A saved ruleset as the setup and the account page see it. */
export interface SavedRuleset {
  id: string;
  name: string;
  ruleset: CustomRuleset;
  /** The player's preferred ruleset (at most one; none means Standard, DEV-1164). */
  preferred?: boolean;
}

export const RULESET_NAME_MAX = 40;
/** How many rulesets one player can save. */
export const MAX_SAVED_RULESETS = 30;

/** A ruleset name as stored: trimmed, inner whitespace collapsed. */
export function cleanRulesetName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Why a ruleset name is not allowed, or null. */
export function rulesetNameProblem(name: unknown): string | null {
  if (typeof name !== "string") return "name must be text";
  const clean = cleanRulesetName(name);
  if (clean.length < 1 || clean.length > RULESET_NAME_MAX) return `name must be 1-${RULESET_NAME_MAX} characters`;
  return null;
}

/** Why a submitted Custom table cannot be saved, or null. */
export function customRulesetShapeProblem(value: unknown): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "ruleset must be an object";
  const v = value as Record<string, unknown>;
  if ("removedRanks" in v) return "removedRanks is not allowed in a saved ruleset";
  const problem = rulesetProblem(v.powers, v.jokers);
  if (problem) return problem;
  if (typeof v.fourKindSteal !== "boolean" || typeof v.counterEight !== "boolean") return "extras must be true or false";
  if (v.house !== undefined) return houseShapeProblem(v.house);
  return null;
}

/**
 * The stored form of a Custom table: only its four fields (anything else is dropped), and
 * counter-eight off without a Skip card. Check it with `customRulesetShapeProblem` first.
 */
export function toStoredRuleset(value: CustomRuleset): CustomRuleset {
  return {
    powers: { ...value.powers },
    jokers: value.jokers,
    fourKindSteal: value.fourKindSteal,
    counterEight: value.counterEight && value.powers.skip !== undefined,
    ...(value.house !== undefined ? { house: toStoredHouse(value.house) } : {}),
  };
}

/** Whether two Custom tables play the same (counter-eight only counts with a Skip card). */
export function sameCustomRuleset(a: CustomRuleset, b: CustomRuleset): boolean {
  const sa = toStoredRuleset(a);
  const sb = toStoredRuleset(b);
  return samePowers(sa.powers, sb.powers) && sa.jokers === sb.jokers && sa.fourKindSteal === sb.fourKindSteal && sa.counterEight === sb.counterEight && sameHouse(sa.house, sb.house);
}

/** The room request fields for a saved ruleset (the server builds the table from these). */
export function savedRulesetInput(saved: CustomRuleset): Pick<RoomConfigInput, "powers" | "jokers" | "cards"> {
  const s = toStoredRuleset(saved);
  return { powers: s.powers, jokers: s.jokers, cards: { fourKindSteal: s.fourKindSteal, counterEight: s.counterEight } };
}

/** The name a table's ruleset shows: its saved name, else Standard, Advanced or Custom. */
export function rulesetDisplayName(
  config: (NonNullable<Parameters<typeof rulesetChoiceOf>[0]> & { name?: unknown }) | null | undefined,
): string {
  const name = typeof config?.name === "string" ? cleanRulesetName(config.name) : "";
  return name || RULESET_NAME[rulesetChoiceOf(config)];
}

/** One line on what a Custom table does: "Reset 2 · Mirror 3 · Burn 10 · 4 jokers". */
export function rulesetLine(r: CustomRuleset): string {
  const powers = POWER_IDS.filter((p) => r.powers[p] !== undefined).map((p) => `${POWER_INFO[p].name} ${r.powers[p]}`);
  const jokers = r.jokers === 0 ? "No jokers" : r.jokers === 1 ? "1 joker" : `${r.jokers} jokers`;
  return [...powers, jokers].join(" · ");
}

/** The house line of a ruleset ("Stealing · Table lock · Expert"), or null for an older one that has no house. */
export function rulesetHouseLine(r: CustomRuleset): string | null {
  return r.house ? houseLine(r.house, stealingOf(r)) : null;
}

/** The analytics name of a setup choice (events keep "basic" and "sa" for the presets). */
export function analyticsRuleset(choice: RulesetChoice | SetupChoice): "basic" | "sa" | "custom" {
  return choice === "standard" ? "basic" : choice === "advanced" ? "sa" : "custom";
}

/** The fixed message for a failed save or rename of a saved ruleset (never the server text). */
export function savedRulesetErrorMessage(status: number | "network"): string {
  if (status === 409) return `You have ${MAX_SAVED_RULESETS} saved rulesets. Delete one on your account page first.`;
  if (status === 422) return `Give it a name of 1 to ${RULESET_NAME_MAX} characters.`;
  if (status === 401) return "Sign in to save rulesets.";
  if (status === 429) return "Too many saves. Try again in a minute.";
  if (status === 404) return "That ruleset is gone. Reload the page.";
  return "Could not save the ruleset. Try again.";
}

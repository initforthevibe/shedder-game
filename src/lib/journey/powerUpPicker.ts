import type { Star } from "./difficulty";
import type { JourneyLevel } from "./levels";
import { powerUpsAllowed, startJokerOffered, ZERO_POWER_UPS, type PowerUpCounts, type PowerUpKind } from "./powerUps";

/**
 * What the level sheet's "Bring" row shows (DEV-1165). Pure: the sheet only renders this.
 * `none` = nothing to show (nothing owned); `blocked` = level 5 star 3 with something owned;
 * `row` = one toggle per owned power-up that may be brought here.
 */
export type PickerOption = { kind: PowerUpKind; label: string; count: number };
export type PickerView = { state: "none" } | { state: "blocked"; line: string } | { state: "row"; options: PickerOption[] };

export const NO_POWER_UPS_LINE = "The third star is won without power-ups.";

const KINDS: readonly PowerUpKind[] = ["blockers", "draws", "startJokers"];

const labelOf = (kind: PowerUpKind, count: number): string =>
  kind === "blockers" ? `Joker Blocker ×${count}` : kind === "draws" ? `Extra Draw ×${count}` : count > 1 ? `Starting Joker ×${count}` : "Starting Joker";

export function pickerFor(level: JourneyLevel, star: Star, inventory: PowerUpCounts): PickerView {
  const owned = KINDS.some((k) => inventory[k] > 0);
  if (!owned) return { state: "none" };
  if (!powerUpsAllowed(level.id, star)) return { state: "blocked", line: NO_POWER_UPS_LINE };
  const options = KINDS.filter((k) => inventory[k] > 0 && (k !== "startJokers" || startJokerOffered(level))).map((kind) => ({
    kind,
    label: labelOf(kind, inventory[kind]),
    count: inventory[kind],
  }));
  return options.length > 0 ? { state: "row", options } : { state: "none" };
}

/** A toggle on brings the whole owned count of its kind. */
export function broughtFrom(inventory: PowerUpCounts, on: ReadonlySet<PowerUpKind>): PowerUpCounts {
  const out = { ...ZERO_POWER_UPS };
  for (const kind of on) out[kind] = inventory[kind];
  return out;
}

/** The power-ups switched on for one level and star. */
export type PickedState = { key: string; on: ReadonlySet<PowerUpKind> };

/**
 * The picked toggles for `key` (`${level}-${star}`): the same object while the key is unchanged, a
 * fresh all-off one when it changed. The sheet stores the result, so going to another star and back
 * never restores the old toggles.
 */
export function pickedFor(picked: PickedState, key: string): PickedState {
  return picked.key === key ? picked : { key, on: new Set() };
}

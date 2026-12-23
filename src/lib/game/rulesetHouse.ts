import { PRISON_RULES } from "@/../content/rules";
import type { PrisonToggles } from "@/engine/types";
import { PRISON_RULE_KEY } from "./config";
import { TABLE_LEVEL_KEY, tableLevel, withTableLevel, type TableLevel } from "./tableLevel";

/**
 * The house rules and starting level a ruleset package carries (DEV-1282). Pure and small: it reads
 * only the prison-rule catalogue, the title-to-key map and the table level helpers.
 */
export type HouseKey = Exclude<keyof PrisonToggles, "noSafetyNet" | "looseTableau">;

/** The house rules a package can carry: every digital prison rule except the table level. */
export const HOUSE_PRISON_KEYS: readonly HouseKey[] = PRISON_RULES.filter((r) => r.digital)
  .map((r) => PRISON_RULE_KEY[r.title])
  .filter((k): k is HouseKey => k !== undefined && k !== TABLE_LEVEL_KEY);

const TITLE_OF: Record<string, string> = Object.fromEntries(
  PRISON_RULES.filter((r) => r.digital).map((r) => [PRISON_RULE_KEY[r.title], r.title]),
);

export interface RulesetHouse {
  prison: Record<HouseKey, boolean>;
  level: TableLevel;
}

/** Why a submitted house is not valid, or null. Every key must be present and boolean. */
export function houseShapeProblem(value: unknown): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return "house must be an object";
  const v = value as Record<string, unknown>;
  if (v.level !== "beginner" && v.level !== "expert") return "house level must be beginner or expert";
  const prison = v.prison;
  if (typeof prison !== "object" || prison === null || Array.isArray(prison)) return "house prison must be an object";
  const p = prison as Record<string, unknown>;
  for (const k of Object.keys(p)) {
    if (!(HOUSE_PRISON_KEYS as readonly string[]).includes(k)) return `unknown house rule: ${k}`;
  }
  for (const k of HOUSE_PRISON_KEYS) {
    if (typeof p[k] !== "boolean") return `house rule ${k} must be true or false`;
  }
  return null;
}

/** The stored form: known keys only, as booleans. Check with `houseShapeProblem` first. */
export function toStoredHouse(h: RulesetHouse): RulesetHouse {
  const prison = {} as Record<HouseKey, boolean>;
  for (const k of HOUSE_PRISON_KEYS) prison[k] = h.prison[k] === true;
  return { prison, level: h.level === "expert" ? "expert" : "beginner" };
}

/** Whether two houses play the same; a missing house only equals a missing house. */
export function sameHouse(a?: RulesetHouse, b?: RulesetHouse): boolean {
  if (a === undefined || b === undefined) return a === b;
  const sa = toStoredHouse(a);
  const sb = toStoredHouse(b);
  return sa.level === sb.level && HOUSE_PRISON_KEYS.every((k) => sa.prison[k] === sb.prison[k]);
}

/** The house of a form's prison flags (every key present, level from `noSafetyNet`). */
export function houseFromForm(prison: Record<string, boolean>): RulesetHouse {
  const out = {} as Record<HouseKey, boolean>;
  for (const k of HOUSE_PRISON_KEYS) out[k] = prison[k] === true;
  return { prison: out, level: tableLevel({ prison }) };
}

/** A copy of the prison flags with every house key and the level set; unrelated keys are kept. */
export function applyHouse(prison: Record<string, boolean>, house: RulesetHouse): Record<string, boolean> {
  const next: Record<string, boolean> = { ...prison };
  for (const k of HOUSE_PRISON_KEYS) next[k] = house.prison[k] === true;
  return withTableLevel(next, house.level);
}

/** One line on a house: "Stealing · Table lock · Expert", or "No house rules · Beginner". */
export function houseLine(h: RulesetHouse, stealing: boolean): string {
  const rules = [
    ...(stealing ? ["Stealing"] : []),
    ...HOUSE_PRISON_KEYS.filter((k) => h.prison[k] === true).map((k) => TITLE_OF[k]),
  ];
  const level = h.level === "expert" ? "Expert" : "Beginner";
  return [...(rules.length ? rules : ["No house rules"]), level].join(" · ");
}

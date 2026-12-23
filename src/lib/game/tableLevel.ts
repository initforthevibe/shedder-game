/**
 * Beginner / Expert: the table level is the existing house rule `prison.noSafetyNet`, nothing more.
 * Beginner (default): unplayable cards are greyed out. Expert: no hints, any card may be played and a
 * wrong one eats the pile. It is a room setting, the same for everyone, and is stored only in the
 * ruleset JSON that already exists. This is the single place that reads or writes the mapping.
 */
export type TableLevel = "beginner" | "expert";

export const TABLE_LEVELS: readonly TableLevel[] = ["beginner", "expert"];

/** Chip text for the lobby's settings summary. */
export const TABLE_LEVEL_LABEL: Record<TableLevel, string> = {
  beginner: "Beginner table",
  expert: "Expert table",
};

/** The one-line explanation next to each option. */
export const TABLE_LEVEL_HINT: Record<TableLevel, string> = {
  beginner: "Unplayable cards are greyed out.",
  expert: "No hints. Play a wrong card and you eat the pile.",
};

/** The engine prison key behind Expert. */
export const TABLE_LEVEL_KEY = "noSafetyNet";

/** Prison keys that have their own control and so are left out of the house-rule list. */
export const HOUSE_RULE_KEYS_HIDDEN: readonly string[] = [TABLE_LEVEL_KEY];

/** The level of anything with a ruleset's `prison` flags: a form state, a stored ruleset or a full engine config. */
export function tableLevel(
  source: { prison?: object | null } | null | undefined,
): TableLevel {
  const flags = source?.prison as Record<string, unknown> | null | undefined;
  return flags?.[TABLE_LEVEL_KEY] === true ? "expert" : "beginner";
}

/** A copy of the prison flags with the level applied; every other flag is kept. */
export function withTableLevel(
  prison: Record<string, boolean>,
  level: TableLevel,
): Record<string, boolean> {
  return { ...prison, [TABLE_LEVEL_KEY]: level === "expert" };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { customRulesetProblem, type RoomConfigInput } from "./config";
import {
  cleanRulesetName,
  customRulesetShapeProblem,
  savedRulesetInput,
  type CustomRuleset,
  type SavedRuleset,
} from "./customRuleset";
import { applyHouse, type RulesetHouse } from "./rulesetHouse";
import { tableLevel } from "./tableLevel";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRulesetId(id: unknown): id is string {
  return typeof id === "string" && UUID.test(id);
}

/** A stored row as the app sees it, or null when the stored JSON is not a valid Custom table. */
export function rowToSavedRuleset(row: { id: string; name: string; ruleset: unknown; is_preferred?: boolean | null }): SavedRuleset | null {
  if (customRulesetShapeProblem(row.ruleset)) return null;
  return { id: row.id, name: row.name, ruleset: row.ruleset as CustomRuleset, preferred: row.is_preferred === true };
}

/**
 * Why a `PUT /api/rulesets/preferred` body is not allowed, or null: exactly `{ id }`, where id is a
 * ruleset id or null (Standard).
 */
export function preferredBodyProblem(body: unknown): string | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return "body must be an object";
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "id") return "body must be exactly { id }";
  const { id } = body as { id: unknown };
  if (id !== null && !isRulesetId(id)) return "id must be a ruleset id or null";
  return null;
}

/** The player's saved rulesets, oldest first (rows with a broken ruleset are left out). */
export async function listSavedRulesets(db: SupabaseClient, ownerId: string): Promise<SavedRuleset[] | null> {
  const { data, error } = await db
    .from("saved_rulesets")
    .select("id, name, ruleset, is_preferred")
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: true });
  if (error) {
    console.error("saved rulesets list failed", error);
    return null;
  }
  return (data ?? []).map(rowToSavedRuleset).filter((r): r is SavedRuleset => r !== null);
}

export type SavedRulesetFields =
  | { ok: true; fields: Pick<RoomConfigInput, "powers" | "jokers" | "cards" | "name">; house?: RulesetHouse }
  | { ok: false; status: 404 | 422 | 500; error: string };

/**
 * The room (or league) request fields for a saved ruleset the player owns: its table and its name.
 * The room then plays its own copy, so later edits to the saved ruleset never change it.
 */
export async function savedRulesetFields(
  db: SupabaseClient,
  ownerId: string,
  savedRulesetId: unknown,
): Promise<SavedRulesetFields> {
  if (!isRulesetId(savedRulesetId)) return { ok: false, status: 422, error: "savedRulesetId must be a ruleset id" };
  const { data, error } = await db
    .from("saved_rulesets")
    .select("id, name, ruleset")
    .eq("id", savedRulesetId)
    .eq("owner_id", ownerId)
    .maybeSingle();
  if (error) {
    console.error("saved ruleset load failed", error);
    return { ok: false, status: 500, error: "failed to load the ruleset" };
  }
  const saved = data ? rowToSavedRuleset(data) : null;
  if (!saved) return { ok: false, status: 404, error: "ruleset not found" };
  return {
    ok: true,
    fields: { ...savedRulesetInput(saved.ruleset), name: cleanRulesetName(saved.name) },
    ...(saved.ruleset.house ? { house: saved.ruleset.house } : {}),
  };
}

export type RequestRuleset =
  | { ok: true; input: Pick<RoomConfigInput, "preset" | "powers" | "jokers" | "cards" | "name">; house?: RulesetHouse }
  | { ok: false; status: 404 | 422 | 500; error: string };

/**
 * The ruleset part of a room or league create request: a preset ("basic" / "sa"), optionally with
 * a custom table (`powers` + `jokers` + `cards`), or a saved ruleset of the player's
 * (`savedRulesetId`, which then wins over any table sent along).
 */
export async function rulesetFromRequest(
  db: SupabaseClient,
  ownerId: string,
  body: Record<string, unknown>,
): Promise<RequestRuleset> {
  const { preset, cards, powers, jokers, savedRulesetId, removedRanks } = body;
  if (preset !== "basic" && preset !== "sa") return { ok: false, status: 422, error: "preset must be 'basic' or 'sa'" };
  const cardSwitches = cards && typeof cards === "object" ? { cards: cards as Partial<RoomConfigInput["cards"]> } : {};

  if (savedRulesetId !== undefined && savedRulesetId !== null) {
    const saved = await savedRulesetFields(db, ownerId, savedRulesetId);
    if (!saved.ok) return saved;
    return { ok: true, input: { preset: "basic", ...saved.fields }, ...(saved.house ? { house: saved.house } : {}) };
  }

  // A custom ruleset (powers on ranks + joker count) must be valid as a whole, or it is refused.
  const problem = customRulesetProblem({ powers, jokers, removedRanks });
  if (problem) return { ok: false, status: 422, error: `invalid ruleset: ${problem}` };
  return {
    ok: true,
    input: {
      preset,
      ...cardSwitches,
      ...(powers !== undefined ? { powers: powers as RoomConfigInput["powers"], jokers: jokers as number } : {}),
    },
  };
}

/**
 * The house rules a table is built with (DEV-1282). With no saved house: the request's prison
 * object as before. With one: the saved ruleset's house rules win over whatever the request sent,
 * and only the table level (`noSafetyNet`) still comes from the request, since the level is the
 * host's choice per table.
 */
export function prisonForTable(
  house: RulesetHouse | undefined,
  requestPrison: unknown,
): Partial<RoomConfigInput["prison"]> | undefined {
  const asObject = typeof requestPrison === "object" && requestPrison !== null && !Array.isArray(requestPrison);
  if (!house) return asObject ? (requestPrison as Partial<RoomConfigInput["prison"]>) : undefined;
  const level = tableLevel({ prison: asObject ? (requestPrison as Record<string, boolean>) : {} });
  return applyHouse({}, { ...house, level }) as Partial<RoomConfigInput["prison"]>;
}

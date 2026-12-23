import type { SupabaseClient } from "@supabase/supabase-js";
import { buildRoomConfig } from "@/lib/game/config";
import type { RoomConfigInput } from "@/lib/game/config";
import { prisonForTable, rulesetFromRequest } from "@/lib/game/savedRulesets";
import type { RuleConfig } from "@/engine";

export type RoomConfigResult = { ok: true; config: RuleConfig } | { ok: false; status: number; error: string };

/**
 * The table's rules from a create or update request body: the preset, a custom table or one of the
 * host's saved rulesets (`rulesetFromRequest`), plus the turn timer and house rules. Shared by
 * `POST /api/rooms` and `PATCH /api/rooms/[id]`, so a table edited in the lobby is built exactly
 * like a new one. `deckCount` is accepted from older clients but ignored: every room is one deck.
 */
export async function roomConfigFromFields(
  db: SupabaseClient,
  userId: string,
  fields: Record<string, unknown>,
): Promise<RoomConfigResult> {
  const { deckCount, turnSeconds, prison, tableTricks } = fields;
  if (tableTricks !== undefined && typeof tableTricks !== "boolean") {
    return { ok: false, status: 422, error: "tableTricks must be true or false" };
  }
  if (deckCount !== undefined && deckCount !== 1 && deckCount !== 2) {
    return { ok: false, status: 422, error: "deckCount must be 1 or 2" };
  }
  const ruleset = await rulesetFromRequest(db, userId, fields);
  if (!ruleset.ok) return { ok: false, status: ruleset.status, error: ruleset.error };

  const input: RoomConfigInput = {
    ...ruleset.input,
    tableTricks,
    ...(typeof turnSeconds === "number" ? { turnSeconds } : {}),
    ...(() => {
      const p = prisonForTable(ruleset.house, prison);
      return p ? { prison: p } : {};
    })(),
  };
  return { ok: true, config: buildRoomConfig(input) };
}

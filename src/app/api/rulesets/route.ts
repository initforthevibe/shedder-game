import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import {
  MAX_SAVED_RULESETS,
  cleanRulesetName,
  customRulesetShapeProblem,
  rulesetNameProblem,
  toStoredRuleset,
  type CustomRuleset,
} from "@/lib/game/customRuleset";
import { listSavedRulesets } from "@/lib/game/savedRulesets";

/** The signed-in player's saved rulesets. Own rows only (RLS on saved_rulesets). */
export async function GET() {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  const rulesets = await listSavedRulesets(db, user.id);
  if (!rulesets) return jsonError(500, "failed to load rulesets");
  return NextResponse.json({ rulesets });
}

/** Save a Custom table under a name: { name, ruleset: { powers, jokers, fourKindSteal, counterEight } }. */
export async function POST(request: Request) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  if (!(await rateLimit(`ruleset-save:${user.id}`, 20, 60))) {
    return jsonError(429, "too many saves, try again in a minute");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const { name, ruleset } = (body ?? {}) as Record<string, unknown>;
  const nameProblem = rulesetNameProblem(name);
  if (nameProblem) return jsonError(422, nameProblem);
  const shapeProblem = customRulesetShapeProblem(ruleset);
  if (shapeProblem) return jsonError(422, `invalid ruleset: ${shapeProblem}`);

  const { count, error: countErr } = await db
    .from("saved_rulesets")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", user.id);
  if (countErr) {
    console.error("saved rulesets count failed", countErr);
    return jsonError(500, "failed to save the ruleset");
  }
  if ((count ?? 0) >= MAX_SAVED_RULESETS) return jsonError(409, "too many saved rulesets");

  const stored = toStoredRuleset(ruleset as CustomRuleset);
  const clean = cleanRulesetName(name as string);
  const { data, error } = await db
    .from("saved_rulesets")
    .insert({ owner_id: user.id, name: clean, ruleset: stored })
    .select("id")
    .single();
  if (error || !data) {
    console.error("saved ruleset insert failed", error);
    return jsonError(500, "failed to save the ruleset");
  }
  return NextResponse.json({ ruleset: { id: data.id, name: clean, ruleset: stored } }, { status: 201 });
}

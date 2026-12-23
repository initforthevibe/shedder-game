import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import { cleanRulesetName, rulesetNameProblem } from "@/lib/game/customRuleset";
import { isRulesetId } from "@/lib/game/savedRulesets";

/**
 * Rename a saved ruleset: { name }. Own rows only (RLS). Tables already set up from it keep their
 * own copy and old name.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");
  if (!(await rateLimit(`ruleset-save:${user.id}`, 20, 60))) {
    return jsonError(429, "too many saves, try again in a minute");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "invalid JSON");
  }
  const { name } = (body ?? {}) as Record<string, unknown>;
  const problem = rulesetNameProblem(name);
  if (problem) return jsonError(422, problem);

  const clean = cleanRulesetName(name as string);
  const { data, error } = await db
    .from("saved_rulesets")
    .update({ name: clean, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("saved ruleset rename failed", error);
    return jsonError(500, "failed to rename the ruleset");
  }
  if (!data) return jsonError(404, "ruleset not found");
  return NextResponse.json({ id, name: clean });
}

/** Delete a saved ruleset. Tables already set up from it keep playing their own copy. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return jsonError(401, "unauthorized");

  const { id } = await params;
  if (!isRulesetId(id)) return jsonError(404, "ruleset not found");

  const { data, error } = await db
    .from("saved_rulesets")
    .delete()
    .eq("id", id)
    .eq("owner_id", user.id)
    .select("id");
  if (error) {
    console.error("saved ruleset delete failed", error);
    return jsonError(500, "failed to delete the ruleset");
  }
  if (!data || data.length === 0) return jsonError(404, "ruleset not found");
  return new NextResponse(null, { status: 204 });
}

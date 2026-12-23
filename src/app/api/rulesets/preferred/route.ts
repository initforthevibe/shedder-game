import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { jsonError, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { preferredBodyProblem } from "@/lib/game/savedRulesets";

/**
 * Sets the signed-in player's preferred ruleset (DEV-1164): `{ id }`, one of their saved rulesets,
 * or null for Standard. The flag lives on saved_rulesets; `set_preferred_ruleset` (security invoker,
 * so RLS keeps it to the caller's rows) clears the old one and sets the new one.
 */
export async function PUT(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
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
  const problem = preferredBodyProblem(body);
  if (problem) return jsonError(422, problem);
  const id = (body as { id: string | null }).id;

  const { data, error } = await db.rpc("set_preferred_ruleset", { p_id: id });
  if (error) {
    console.error("set preferred ruleset failed", error);
    return jsonError(500, "failed to set the preferred ruleset");
  }
  if (data !== true) return jsonError(404, "ruleset not found");
  return NextResponse.json({ preferredId: id });
}

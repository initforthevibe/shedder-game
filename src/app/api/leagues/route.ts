import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { buildRoomConfig } from "@/lib/game/config";
import { prisonForTable, rulesetFromRequest } from "@/lib/game/savedRulesets";
import { capErrorOf } from "@/lib/leagues/invites";
import { insertLeagueMember, joinFailureStatus } from "@/lib/leagues/join";
import { confirmationFor, effectsFor, isLevel, levelTransition } from "@/lib/leagues/visibility";

export async function POST(req: NextRequest) {
  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  if (!(await rateLimit(`league-create:${user.id}`, 10, 60))) {
    return jsonError(429, "too many leagues — try again in a minute");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }

  const fields = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const { name, visibility, deckCount, turnSeconds, prison, confirmPublic } = fields;

  // Validate name
  const trimmedName = typeof name === "string" ? name.trim() : "";
  if (trimmedName.length < 1 || trimmedName.length > 40) {
    return jsonError(422, "name must be 1–40 characters");
  }

  // Validate visibility (Invite only, By request, Public).
  if (!isLevel(visibility)) {
    return jsonError(422, "visibility must be invite_only, request or public");
  }

  // Going Public from the start needs the same confirmation as switching later; nothing is created
  // without it. A Public league is stamped for outsider watching at creation (the admin just confirmed).
  const publicAtCreation = confirmationFor(levelTransition("invite_only", visibility)) === "public";
  if (publicAtCreation && confirmPublic !== true) {
    return NextResponse.json(
      { error: "confirmation required", code: "confirm_required", confirm: "public", effects: effectsFor("to_public") },
      { status: 409 },
    );
  }

  // deckCount is accepted from older clients but ignored: every game is one deck.
  if (deckCount !== undefined && deckCount !== 1 && deckCount !== 2) {
    return jsonError(422, "deckCount must be 1 or 2");
  }

  const db = createServiceClient();
  // Standard, Advanced, a custom table or one of the admin's saved rulesets. The league stores its
  // own copy (with the name): every league room plays it, whatever happens to the saved one.
  const ruleset = await rulesetFromRequest(db, user.id, fields);
  if (!ruleset.ok) return jsonError(ruleset.status, ruleset.error);

  const config = buildRoomConfig({
    ...ruleset.input,
    turnSeconds: typeof turnSeconds === "number" ? turnSeconds : undefined,
    prison: prisonForTable(ruleset.house, prison),
  });

  const { data: league, error: leagueError } = await db
    .from("leagues")
    .insert({
      name: trimmedName,
      visibility,
      admin_id: user.id,
      ruleset: config,
      ...(publicAtCreation ? { rail_public_at: new Date().toISOString() } : {}),
    })
    .select("id, invite_code")
    .single();

  if (leagueError || !league) {
    // The creation cap (10 leagues per player) is a database trigger.
    if (capErrorOf(leagueError) === "createLimit") return jsonError(409, "too many leagues created");
    console.error("Failed to create league", leagueError);
    return jsonError(500, "Failed to create league");
  }

  const outcome = await insertLeagueMember(db, league.id, user.id, "admin");
  if (outcome !== "ok") {
    // Best-effort cleanup so a failed membership insert doesn't orphan the league.
    await db.from("leagues").delete().eq("id", league.id);
    const failure = joinFailureStatus(outcome);
    return jsonError(failure.status, failure.error);
  }

  return NextResponse.json(
    { id: league.id, inviteCode: league.invite_code },
    { status: 201 },
  );
}

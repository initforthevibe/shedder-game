import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit, broadcastMany } from "@/lib/game/api";
import { getLeagueDetail } from "@/lib/game/leagues";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/realtime/topics";
import { LEAGUE_SETTINGS_PER_HOUR } from "@/lib/leagues/limits";
import { loadLeagueCore } from "@/lib/leagues/requestsLoad";
import { endedRailMessages, parseSettingsPatch, planSettings } from "@/lib/leagues/settings";
import { applyLeagueLevel } from "@/lib/leagues/settingsLoad";
import { railPublicOf } from "@/lib/leagues/visibility";

const NOT_FOUND = "League not found";

/**
 * The viewer-shaped league (privacy tiers, spec 2026-11-20 section 3). 401 signed out, 404 unknown or
 * malformed id, otherwise 200: never 403, so the status says nothing about the league beyond the
 * body the viewer is allowed to see (`viewer`, `access`, a filtered roster, a null ruleset for an
 * outsider of a non-public league).
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const { id } = await params;
  const result = await getLeagueDetail(createServiceClient(), id, user.id);

  if (result.status === 404) return jsonError(404, NOT_FOUND);
  if (result.status !== 200) return jsonError(500, "Failed to load league");

  return NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } });
}

/**
 * Change the level and the outsider-watching switch. Admin only: an unknown league and a caller who
 * is not the admin get the same 404. Going Public and leaving Public need a confirmation
 * (`confirm: "public"` / `"downgrade"`), asked for with 409 `{ code: "confirm_required", confirm,
 * effects }` and nothing changed. 200 `{ visibility, railPublic, inviteCode }` (the invite code is
 * the new one after a downgrade).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!requestIsSameOrigin(req)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, NOT_FOUND);

  if (!(await rateLimit(`league-settings:${user.id}`, LEAGUE_SETTINGS_PER_HOUR, 3600))) {
    return jsonError(429, "too many changes — try again later");
  }

  const db = createServiceClient();
  const league = await loadLeagueCore(db, id);
  if (!league || league.adminId !== user.id) return jsonError(404, NOT_FOUND);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }
  const parsed = parseSettingsPatch(body);
  if (!parsed.ok) return jsonError(422, "visibility must be invite_only, request or public");

  const railConfirmed = railPublicOf(league.visibility, league.railPublicAt);
  const plan = planSettings(league.visibility, railConfirmed, parsed.patch);

  if (plan.kind === "confirm_required") {
    return NextResponse.json(
      { error: "confirmation required", code: "confirm_required", confirm: plan.confirm, effects: plan.effects },
      { status: 409 },
    );
  }
  if (plan.kind === "noop") {
    return NextResponse.json({
      visibility: league.visibility,
      railPublic: railConfirmed,
      inviteCode: null,
    });
  }

  const applied = await applyLeagueLevel(db, id, plan.to, plan.railPublic);
  if (!applied) return jsonError(500, "Failed to update league");

  // Outsiders who were watching: tell the open clients now (they re-ask the rail route, which
  // re-checks access). Best effort: the routes and the policy no longer let them in either way.
  const ended = endedRailMessages(applied.endedRooms);
  if (ended.length > 0) await broadcastMany(ended);

  return NextResponse.json({
    visibility: plan.to,
    railPublic: railPublicOf(plan.to, applied.railPublicAt),
    inviteCode: plan.transition === "from_public" ? applied.inviteCode : null,
  });
}

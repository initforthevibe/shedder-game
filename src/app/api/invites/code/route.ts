import { NextRequest, NextResponse } from "next/server";
import { requireUser, jsonError, createServiceClient, rateLimit } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { getOrCreateReferralCode } from "@/lib/invites/referralServer";
import { loadQualifiedInvitees } from "@/lib/achievements/load";

const PER_WINDOW = 30;
const WINDOW_SECONDS = 600;

/**
 * DEV-589: the signed-in player's own referral code (created on first use) and how many people
 * joined through their invites, for the Invite panel. Own data only; the code is never read from
 * the browser by any other route and never reaches analytics.
 */
export async function POST(req: NextRequest) {
  if (!requestIsSameOrigin(req)) return jsonError(403, "forbidden");

  const user = await requireUser();
  if (!user) return jsonError(401, "Unauthorized");

  if (!(await rateLimit(`invite-code:${user.id}`, PER_WINDOW, WINDOW_SECONDS))) return jsonError(429, "too many attempts");

  const db = createServiceClient();
  const code = await getOrCreateReferralCode(db, user.id);
  if (!code) return jsonError(500, "code_unavailable");
  const { count } = await loadQualifiedInvitees(db, user.id);
  return NextResponse.json({ code, joined: count }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

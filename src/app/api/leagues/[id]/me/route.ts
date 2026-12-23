import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/realtime/topics";
import { SHOW_ON_PROFILE_PER_HOUR } from "@/lib/leagues/limits";
import { setShowOnProfile } from "@/lib/leagues/requestsLoad";

/**
 * A member's own switch: does this league show on my profile (and in the roster outsiders see of a
 * non-public league)? Body `{ showOnProfile: boolean }`. 200 `{ showOnProfile }`; 404 for a
 * non-member and an unknown league (same body); 422 for a bad body. Own row only: the target is the
 * caller, never a body field.
 */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");

  if (!(await rateLimit(`league-show-profile:${user.id}`, SHOW_ON_PROFILE_PER_HOUR, 3600))) {
    return jsonError(429, "slow down");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "Invalid JSON");
  }
  const show = body && typeof body === "object" ? (body as Record<string, unknown>).showOnProfile : undefined;
  if (typeof show !== "boolean") return jsonError(422, "showOnProfile must be true or false");

  const outcome = await setShowOnProfile(createServiceClient(), id, user.id, show);
  if (outcome === "not_member") return jsonError(404, "not found");
  if (outcome === "error") return jsonError(500, "could not save");
  return NextResponse.json({ showOnProfile: show });
}

import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { clientAddress } from "@/lib/clientAddress";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isUuid } from "@/lib/realtime/topics";
import { JOIN_REQUESTS_PER_ADDRESS_PER_HOUR, JOIN_REQUESTS_PER_HOUR } from "@/lib/leagues/limits";
import { listPendingRequests, loadLeagueCore, submitJoinRequest } from "@/lib/leagues/requestsLoad";

type Ctx = { params: Promise<{ id: string }> };

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Ask to join a By request league (privacy tiers, spec section 5.1). No body: there is no note.
 * 200 `{ status: "requested" | "member" }`; 404 for an unknown league and for an Invite only league
 * (one answer); 409 `use_join` (the league is Public now), `cooldown` (declined within 14 days),
 * `too_many_requests` (you hold 10 pending) or `request_limit` (the league holds 50); 429. A player
 * who is blocked by the admin (or blocked them) gets 200 `requested` and nothing is written.
 */
export async function POST(request: Request, { params }: Ctx) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");

  if (!(await rateLimit(`league-join-requests:${user.id}`, JOIN_REQUESTS_PER_HOUR, 3600))) {
    return jsonError(429, "too many requests");
  }
  const address = clientAddress(request.headers);
  if (address && !(await rateLimit(`league-join-requests-ip:${address}`, JOIN_REQUESTS_PER_ADDRESS_PER_HOUR, 3600))) {
    return jsonError(429, "too many requests");
  }

  const outcome = await submitJoinRequest(createServiceClient(), id, user.id);
  switch (outcome) {
    case "requested":
    case "member":
      return NextResponse.json({ status: outcome }, { headers: NO_STORE });
    case "not_found":
      return jsonError(404, "not found");
    case "use_join":
      return NextResponse.json({ error: "league is public", code: "use_join" }, { status: 409 });
    case "cooldown":
      return NextResponse.json({ error: "try again later", code: "cooldown" }, { status: 409 });
    case "too_many_requests":
      return NextResponse.json({ error: "too many pending requests", code: "too_many_requests" }, { status: 409 });
    case "request_limit":
      return NextResponse.json({ error: "this league has too many requests", code: "request_limit" }, { status: 409 });
    default:
      return jsonError(500, "could not send request");
  }
}

/**
 * The league's pending requests, oldest first. League admin only; everyone else (and an unknown or
 * malformed id) gets the same 404. Each row: `{ id, createdAt, player: { name, avatar, memberSince,
 * gamesPlayed } }`, no player id.
 */
export async function GET(_request: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");

  const db = createServiceClient();
  const league = await loadLeagueCore(db, id);
  if (!league || league.adminId !== user.id) return jsonError(404, "not found");

  const requests = await listPendingRequests(db, id);
  if (!requests) return jsonError(500, "could not load");
  return NextResponse.json({ requests }, { headers: NO_STORE });
}

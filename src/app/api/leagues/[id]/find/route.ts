import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { isMember } from "@/lib/game/leagues";
import { isUuid } from "@/lib/follows/rules";
import { normaliseSearchName } from "@/lib/leagues/findPlayer";
import { findByName } from "@/lib/leagues/invitesLoad";
import { FIND_SEARCHES_PER_HOUR } from "@/lib/leagues/limits";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Find a player to invite by name (DEV-586). `?name=` is matched EXACTLY and case-insensitively
 * (2 to 40 characters, no prefix or fuzzy matching, so the route cannot list players); up to 5
 * matches with their picture and the month they joined, so same-named players can be told apart.
 * Members only (a non-member and an unknown league get the same 404), 20 searches per hour.
 * Nothing about the name is logged.
 */
export async function GET(request: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  const { id } = await params;
  if (!isUuid(id)) return jsonError(404, "not found");
  const name = normaliseSearchName(new URL(request.url).searchParams.get("name"));
  if (!name) return jsonError(422, "name must be 2 to 40 characters");

  const db = createServiceClient();
  if (!(await isMember(db, id, user.id))) return jsonError(404, "not found");
  if (!(await rateLimit(`league-find:${user.id}`, FIND_SEARCHES_PER_HOUR, 3600))) return jsonError(429, "slow down");

  const players = await findByName(db, id, user.id, name);
  if (!players) return jsonError(500, "could not search");
  return NextResponse.json({ players }, { headers: { "Cache-Control": "private, no-store" } });
}

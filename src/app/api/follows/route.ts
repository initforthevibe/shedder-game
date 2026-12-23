import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { loadFriendsPage } from "@/lib/follows/load";
import { parseBefore, parseLimit, parseTab } from "@/lib/follows/rules";

/**
 * The signed-in player's OWN Following or Followers list (DEV-580), newest first. Nobody can ask
 * for another player's list: there is no id parameter. `before` is the `next` cursor of the
 * previous page.
 */
export async function GET(request: Request) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  const url = new URL(request.url);
  const tab = parseTab(url.searchParams.get("tab"));
  if (!tab) return jsonError(400, "bad request");
  if (!(await rateLimit(`follow-list:${user.id}`, 60, 60))) return jsonError(429, "slow down");

  const page = await loadFriendsPage(
    createServiceClient(),
    user.id,
    tab,
    parseLimit(url.searchParams.get("limit")),
    parseBefore(url.searchParams.get("before")),
  );
  if (!page) return jsonError(500, "could not load");
  return NextResponse.json(page, { headers: { "Cache-Control": "private, no-store" } });
}

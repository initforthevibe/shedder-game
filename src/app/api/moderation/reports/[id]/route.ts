import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { isModerator } from "@/lib/avatarUpload";
import { setReportStatus } from "@/lib/moderation/load";
import { isUuid } from "@/lib/moderation/rules";

type Ctx = { params: Promise<{ id: string }> };

/** Close a report as handled or dismissed (DEV-592). Body: { status }. Moderators only; anyone else gets a plain 404. */
export async function POST(request: Request, { params }: Ctx) {
  const user = await requireUser();
  if (!user || !isModerator(user, process.env.AVATAR_MODERATOR_IDS)) return jsonError(404, "not_found");
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  if (!(await rateLimit(`report-moderate:${user.id}`, 300, 3600))) return jsonError(429, "slow down");

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const status = body && typeof body === "object" ? (body as Record<string, unknown>).status : undefined;
  if (!isUuid(id) || (status !== "handled" && status !== "dismissed")) return jsonError(400, "bad request");

  const ok = await setReportStatus(createServiceClient(), id, status);
  if (!ok) return jsonError(500, "could not save");
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}

import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { createReport } from "@/lib/moderation/load";
import { REPORTS_PER_HOUR, parseReportInput } from "@/lib/moderation/rules";

/**
 * Report a player or a chat message (DEV-592). Body: { reportedId, kind?, reason, note?, roomId?,
 * messageText? }. The answer is `200 { ok: true }` for any well-formed report, whether or not the
 * target exists, is yourself, or the report is a duplicate of one from the last 24 hours (no second
 * row): no existence oracle. 10 per hour per player. Nothing about a report goes to analytics.
 */
export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "bad request");
  }
  const input = parseReportInput(body);
  if (!input) return jsonError(400, "bad request");
  if (!(await rateLimit(`report:${user.id}`, REPORTS_PER_HOUR, 3600))) return jsonError(429, "slow down");

  const result = await createReport(createServiceClient(), user.id, input);
  if (result === "error") return jsonError(500, "could not report");
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "private, no-store" } });
}

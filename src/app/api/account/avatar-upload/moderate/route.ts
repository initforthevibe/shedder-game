import { NextResponse } from "next/server";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import { BUCKET_APPROVED, BUCKET_PENDING, afterDecision, isDecision, isModerator, uploadPath } from "@/lib/avatarUpload";
import { removeUploadFile } from "@/lib/avatarUploadStorage";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Approve or reject a pending profile picture (DEV-449). Body: { profileId, token, decision }.
 * Only the allow-list in AVATAR_MODERATOR_IDS may call it (anyone else gets a plain 404). The token
 * must still be the player's current one, so a stale page cannot approve a replaced file; the status
 * flip is a compare-and-set on (id, token, status = pending). Approve copies the file into the
 * public avatar-approved bucket first, then flips the status, then drops the private copy.
 */
export async function POST(request: Request) {
  const user = await requireUser();
  if (!user || !isModerator(user, process.env.AVATAR_MODERATOR_IDS)) return jsonError(404, "not_found");
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  if (!(await rateLimit(`avatar-moderate:${user.id}`, 120, 3600))) return jsonError(429, "too_many");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const b = (body ?? {}) as Record<string, unknown>;
  const profileId = typeof b.profileId === "string" ? b.profileId : "";
  const token = typeof b.token === "string" ? b.token : "";
  if (!UUID.test(profileId) || !UUID.test(token) || !isDecision(b.decision)) {
    return jsonError(400, "bad_request");
  }
  const next = afterDecision("pending", b.decision);
  if (!next) return jsonError(400, "bad_request");

  const db = createServiceClient();
  const path = uploadPath(profileId, token);

  if (b.decision === "approve") {
    const { error: copyError } = await db.storage
      .from(BUCKET_PENDING)
      .copy(path, path, { destinationBucket: BUCKET_APPROVED });
    // A file that is already there (a repeated click) is fine; the compare-and-set decides.
    if (copyError && !/exists|duplicate/i.test(copyError.message)) {
      console.error("avatar moderate: copy failed");
      return jsonError(500, "upload_failed");
    }
  }

  const { data: changed, error } = await db
    .from("profiles")
    .update({ avatar_upload_status: next })
    .eq("id", profileId)
    .eq("avatar_upload_token", token)
    .eq("avatar_upload_status", "pending")
    .select("id");
  if (error) {
    console.error("avatar moderate: update failed", { code: error.code });
    return jsonError(500, "upload_failed");
  }
  if (!changed || changed.length === 0) {
    // Replaced, removed or already decided meanwhile: undo the copy, report it as gone.
    if (b.decision === "approve") await db.storage.from(BUCKET_APPROVED).remove([path]);
    return jsonError(409, "not_found");
  }

  if (b.decision === "approve") {
    await db.storage.from(BUCKET_PENDING).remove([path]);
  } else {
    await removeUploadFile(db, profileId, token);
  }

  return NextResponse.json({ ok: true, status: next });
}

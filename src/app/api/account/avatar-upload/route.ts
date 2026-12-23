import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { createServiceClient, jsonError, rateLimit, requireUser } from "@/lib/game/api";
import { requestIsSameOrigin } from "@/lib/game/sameOrigin";
import {
  BUCKET_PENDING,
  MAX_INPUT_PIXELS,
  UPLOAD_SIZE_PX,
  afterUpload,
  checkUpload,
  uploadPath,
} from "@/lib/avatarUpload";
import { removeUploadFile } from "@/lib/avatarUploadStorage";

export const runtime = "nodejs";

/**
 * Upload your own profile picture (DEV-449). multipart/form-data, field `file`. The file is
 * validated by its bytes, decoded and re-encoded by the server as a 512px square WebP (so no
 * metadata or odd container survives), stored in the private avatar-pending bucket and the profile
 * goes to `pending`. Others keep seeing the character key until a moderator approves. Spec:
 * docs/superpowers/specs/2026-11-18-profile-picture-upload-design.md. Logs carry no personal data.
 */
export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  if (!(await rateLimit(`avatar-upload:${user.id}`, 5, 3600))) return jsonError(429, "too_many");

  let file: FormDataEntryValue | null = null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return jsonError(400, "no_file");
  }
  if (!(file instanceof Blob)) return jsonError(400, "no_file");
  // Cheap early refusal before the whole body is read into memory as bytes.
  if (file.size > 4_000_000) return jsonError(413, "too_big");

  const input = new Uint8Array(await file.arrayBuffer());
  const checked = checkUpload(input);
  if (!checked.ok) return jsonError(checked.error === "too_big" ? 413 : 400, checked.error);

  let output: Buffer;
  try {
    output = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
      .rotate()
      .resize(UPLOAD_SIZE_PX, UPLOAD_SIZE_PX, { fit: "cover", position: "centre" })
      .webp({ quality: 82 })
      .toBuffer(); // metadata is dropped unless asked for
  } catch {
    return jsonError(422, "bad_image");
  }

  const db = createServiceClient();

  const { data: before } = await db
    .from("profiles")
    .select("avatar_upload_token")
    .eq("id", user.id)
    .maybeSingle();

  const token = randomUUID();
  const { error: putError } = await db.storage
    .from(BUCKET_PENDING)
    .upload(uploadPath(user.id, token), output, { contentType: "image/webp", upsert: false });
  if (putError) {
    console.error("avatar upload: store failed");
    return jsonError(500, "upload_failed");
  }

  const { error: rowError } = await db
    .from("profiles")
    .update({
      avatar_upload_token: token,
      avatar_upload_status: afterUpload(),
      avatar_upload_at: new Date().toISOString(),
    })
    .eq("id", user.id);
  if (rowError) {
    console.error("avatar upload: profile update failed", { code: rowError.code });
    await removeUploadFile(db, user.id, token);
    return jsonError(500, "upload_failed");
  }

  // The previous picture (any state) is replaced: remove its files. Best effort.
  const old = before?.avatar_upload_token as string | null | undefined;
  if (old) await removeUploadFile(db, user.id, old);

  return NextResponse.json({ ok: true, status: afterUpload() });
}

/** Remove your own uploaded picture, in any state: files and columns. Back to the character key. */
export async function DELETE(request: Request) {
  const user = await requireUser();
  if (!user) return jsonError(401, "unauthorized");
  if (!requestIsSameOrigin(request)) return jsonError(403, "forbidden");
  if (!(await rateLimit(`avatar-upload-remove:${user.id}`, 20, 3600))) return jsonError(429, "too_many");

  const db = createServiceClient();
  const { data: row } = await db
    .from("profiles")
    .select("avatar_upload_token")
    .eq("id", user.id)
    .maybeSingle();

  const { error } = await db
    .from("profiles")
    .update({ avatar_upload_token: null, avatar_upload_status: null, avatar_upload_at: null })
    .eq("id", user.id);
  if (error) {
    console.error("avatar upload: remove failed", { code: error.code });
    return jsonError(500, "upload_failed");
  }

  const token = row?.avatar_upload_token as string | null | undefined;
  if (token) await removeUploadFile(db, user.id, token);

  return NextResponse.json({ ok: true });
}

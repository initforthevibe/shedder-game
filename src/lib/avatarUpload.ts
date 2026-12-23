// Pure rules for uploaded profile pictures (DEV-449). Spec:
// docs/superpowers/specs/2026-11-18-profile-picture-upload-design.md. No Supabase, Next or sharp
// imports here: the routes call these and do the I/O.

export type UploadStatus = "pending" | "approved" | "rejected";

/** Request body cap. Vercel's request limit is 4.5 MB; stay under it. */
export const MAX_UPLOAD_BYTES = 4_000_000;
/** The stored picture: a square this many pixels wide. */
export const UPLOAD_SIZE_PX = 512;
/** Decode limit handed to the image library, a decompression-bomb guard. */
export const MAX_INPUT_PIXELS = 25_000_000;
/** The browser shrinks photos to this edge before uploading. */
export const CLIENT_MAX_EDGE_PX = 1024;

export const BUCKET_PENDING = "avatar-pending";
export const BUCKET_APPROVED = "avatar-approved";

export const UPLOAD_ERRORS = {
  unauthorized: "Your session ended. Sign in again.",
  forbidden: "That request did not come from this site. Reload the page and try again.",
  too_many: "Too many tries. Wait a while and try again.",
  no_file: "Pick a picture first.",
  too_big: "That picture is too big. Use one under 4 MB.",
  bad_type: "Use a JPEG, PNG or WebP picture.",
  bad_image: "We could not read that picture. Try another one.",
  upload_failed: "We could not save your picture. Try again in a minute.",
  not_found: "Not found.",
  network: "We could not reach the server. Check your connection and try again.",
} as const;

export type UploadErrorCode = keyof typeof UPLOAD_ERRORS;

export function uploadErrorMessage(code: unknown): string {
  if (typeof code === "string" && Object.prototype.hasOwnProperty.call(UPLOAD_ERRORS, code)) {
    return UPLOAD_ERRORS[code as UploadErrorCode];
  }
  return UPLOAD_ERRORS.upload_failed;
}

export type SniffedType = "jpeg" | "png" | "webp";

/** The image type from the first bytes, or null. The declared content type is never trusted. */
export function sniffImageType(bytes: Uint8Array): SniffedType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && // RIFF
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50 // WEBP
  ) {
    return "webp";
  }
  return null;
}

/** Size and type gate before any decoding. */
export function checkUpload(
  bytes: Uint8Array,
): { ok: true; type: SniffedType } | { ok: false; error: "no_file" | "too_big" | "bad_type" } {
  if (bytes.length === 0) return { ok: false, error: "no_file" };
  if (bytes.length > MAX_UPLOAD_BYTES) return { ok: false, error: "too_big" };
  const type = sniffImageType(bytes);
  if (!type) return { ok: false, error: "bad_type" };
  return { ok: true, type };
}

/** The state after an upload: always pending, whatever was there before. */
export function afterUpload(): UploadStatus {
  return "pending";
}

/** A moderator can only decide a pending picture. */
export function canModerate(status: string | null | undefined): boolean {
  return status === "pending";
}

export type Decision = "approve" | "reject";

export function isDecision(value: unknown): value is Decision {
  return value === "approve" || value === "reject";
}

/** The status a decision leads to, or null when the current status cannot be decided. */
export function afterDecision(status: string | null | undefined, decision: Decision): UploadStatus | null {
  if (!canModerate(status)) return null;
  return decision === "approve" ? "approved" : "rejected";
}

/** Storage path of a player's file, in either bucket. */
export function uploadPath(profileId: string, token: string): string {
  return `${profileId}/${token}.webp`;
}

/**
 * Moderator allow-list from the env var AVATAR_MODERATOR_IDS: comma, semicolon or whitespace
 * separated profile ids and/or email addresses. Compared case-insensitively. Empty or unset means
 * nobody (fail closed).
 */
export function parseModerators(raw: string | undefined | null): { ids: Set<string>; emails: Set<string> } {
  const ids = new Set<string>();
  const emails = new Set<string>();
  for (const part of (raw ?? "").split(/[\s,;]+/)) {
    const v = part.trim().toLowerCase();
    if (!v) continue;
    (v.includes("@") ? emails : ids).add(v);
  }
  return { ids, emails };
}

/** True when the signed-in user is on the allow-list. An email counts only when confirmed. */
export function isModerator(
  user: { id: string; email?: string | null; email_confirmed_at?: string | null } | null | undefined,
  raw: string | undefined | null,
): boolean {
  if (!user) return false;
  const { ids, emails } = parseModerators(raw);
  if (ids.has(user.id.toLowerCase())) return true;
  return !!user.email && !!user.email_confirmed_at && emails.has(user.email.toLowerCase());
}

/** Size to draw a photo at so its longer edge is at most `max`; never enlarges. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (!(longest > max) || !(width > 0) || !(height > 0)) return { width, height };
  const k = max / longest;
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/** What the owner is told about their own upload. */
export function ownerStatusLabel(status: string | null | undefined): string | null {
  switch (status) {
    case "pending":
      return "Waiting for review";
    case "approved":
      return "Approved";
    case "rejected":
      return "Not approved";
    default:
      return null;
  }
}

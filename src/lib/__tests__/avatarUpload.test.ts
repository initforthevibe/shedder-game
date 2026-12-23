import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  afterDecision,
  afterUpload,
  canModerate,
  checkUpload,
  fitWithin,
  isDecision,
  isModerator,
  ownerStatusLabel,
  parseModerators,
  sniffImageType,
  uploadErrorMessage,
  uploadPath,
} from "@/lib/avatarUpload";
import {
  approvedUploadUrl,
  avatarUrl,
  displayAvatar,
  parseUploadAvatar,
  shownAvatar,
  uploadAvatarValue,
  withMascot,
} from "@/lib/avatars";

const ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "22222222-2222-4222-8222-222222222222";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);

describe("sniffImageType / checkUpload", () => {
  it("knows jpeg, png and webp by their bytes", () => {
    expect(sniffImageType(JPEG)).toBe("jpeg");
    expect(sniffImageType(PNG)).toBe("png");
    expect(sniffImageType(WEBP)).toBe("webp");
  });
  it("refuses gif, svg, pdf and a lying html file", () => {
    expect(sniffImageType(new TextEncoder().encode("GIF89a...."))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("<svg xmlns='x'></svg>"))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("%PDF-1.7 ......"))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("<html><script>"))).toBeNull();
  });
  it("RIFF without WEBP is not webp", () => {
    expect(sniffImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
  });
  it("gates empty, oversize and wrong type before decoding", () => {
    expect(checkUpload(new Uint8Array())).toEqual({ ok: false, error: "no_file" });
    const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    big.set(JPEG);
    expect(checkUpload(big)).toEqual({ ok: false, error: "too_big" });
    expect(checkUpload(new TextEncoder().encode("not an image at all"))).toEqual({ ok: false, error: "bad_type" });
    expect(checkUpload(PNG)).toEqual({ ok: true, type: "png" });
  });
});

describe("status transitions", () => {
  it("an upload is always pending", () => {
    expect(afterUpload()).toBe("pending");
  });
  it("only a pending picture can be decided", () => {
    expect(canModerate("pending")).toBe(true);
    for (const s of ["approved", "rejected", null, undefined, "x"]) expect(canModerate(s)).toBe(false);
    expect(afterDecision("pending", "approve")).toBe("approved");
    expect(afterDecision("pending", "reject")).toBe("rejected");
    expect(afterDecision("approved", "reject")).toBeNull();
    expect(afterDecision(null, "approve")).toBeNull();
  });
  it("decisions are validated", () => {
    expect(isDecision("approve")).toBe(true);
    expect(isDecision("reject")).toBe(true);
    expect(isDecision("delete")).toBe(false);
    expect(isDecision(undefined)).toBe(false);
  });
  it("labels and messages are fixed", () => {
    expect(ownerStatusLabel("pending")).toBe("Waiting for review");
    expect(ownerStatusLabel("approved")).toBe("Approved");
    expect(ownerStatusLabel("rejected")).toBe("Not approved");
    expect(ownerStatusLabel(null)).toBeNull();
    expect(uploadErrorMessage("too_big")).toMatch(/too big/);
    expect(uploadErrorMessage("zzz")).toBe(uploadErrorMessage("upload_failed"));
  });
  it("storage path is <profile>/<token>.webp", () => {
    expect(uploadPath(ID, TOKEN)).toBe(`${ID}/${TOKEN}.webp`);
  });
});

describe("moderator allow-list", () => {
  it("parses ids and emails, any separator, any case", () => {
    const m = parseModerators(` ${ID.toUpperCase()}, Boss@Example.com;\n other@x.nl `);
    expect(m.ids.has(ID)).toBe(true);
    expect(m.emails.has("boss@example.com")).toBe(true);
    expect(m.emails.has("other@x.nl")).toBe(true);
  });
  it("fails closed when unset or empty", () => {
    expect(isModerator({ id: ID, email: "a@b.nl", email_confirmed_at: "x" }, undefined)).toBe(false);
    expect(isModerator({ id: ID }, "")).toBe(false);
    expect(isModerator(null, ID)).toBe(false);
  });
  it("matches by id, or by confirmed email only", () => {
    expect(isModerator({ id: ID }, ID)).toBe(true);
    expect(isModerator({ id: "x", email: "Boss@example.com", email_confirmed_at: "2026-01-01" }, "boss@example.com")).toBe(true);
    expect(isModerator({ id: "x", email: "boss@example.com", email_confirmed_at: null }, "boss@example.com")).toBe(false);
    expect(isModerator({ id: "x", email: "someone@else.com", email_confirmed_at: "y" }, "boss@example.com")).toBe(false);
  });
});

describe("fitWithin", () => {
  it("shrinks the longer edge and keeps the ratio, never enlarges", () => {
    expect(fitWithin(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 });
    expect(fitWithin(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 });
    expect(fitWithin(800, 600, 1000)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(0, 0, 1000)).toEqual({ width: 0, height: 0 });
  });
});

describe("which picture is shown to whom", () => {
  it("shows the approved upload, as one string", () => {
    const v = shownAvatar({ id: ID, avatar: "frog", avatar_upload_status: "approved", avatar_upload_token: TOKEN });
    expect(v).toBe(uploadAvatarValue(ID, TOKEN));
    expect(parseUploadAvatar(v)).toEqual({ profileId: ID, token: TOKEN });
  });
  it("shows the key for pending, rejected, none, or a missing token", () => {
    for (const status of ["pending", "rejected", null, undefined]) {
      expect(shownAvatar({ id: ID, avatar: "frog", avatar_upload_status: status, avatar_upload_token: TOKEN })).toBe("frog");
    }
    expect(shownAvatar({ id: ID, avatar: "frog", avatar_upload_status: "approved", avatar_upload_token: null })).toBe("frog");
    expect(shownAvatar({ id: ID })).toBeNull();
    expect(shownAvatar({ id: ID, avatar: "frog" })).toBe("frog");
  });
  it("a token that is not a uuid never becomes an upload value", () => {
    expect(shownAvatar({ id: ID, avatar: "frog", avatar_upload_status: "approved", avatar_upload_token: "../../x" })).toBe("frog");
  });
  it("only strictly shaped upload values turn into a URL", () => {
    expect(parseUploadAvatar("upload:evil/../x")).toBeNull();
    expect(parseUploadAvatar(`upload:${ID}/${TOKEN}.webp`)).toBeNull();
    expect(parseUploadAvatar(`upload:${ID}/${TOKEN}?x=1`)).toBeNull();
    expect(parseUploadAvatar("https://evil.example/a.png")).toBeNull();
    expect(parseUploadAvatar(42)).toBeNull();
  });
  it("approvedUploadUrl points at the public approved bucket", () => {
    expect(approvedUploadUrl(ID, TOKEN, "https://x.supabase.co/")).toBe(
      `https://x.supabase.co/storage/v1/object/public/avatar-approved/${ID}/${TOKEN}.webp`,
    );
    expect(approvedUploadUrl(ID, TOKEN, "")).toBeNull();
  });
  it("existing callers are unchanged: keys, mascot and symbols resolve as before", () => {
    expect(avatarUrl("frog")).toBe("/avatars/frog.webp");
    expect(avatarUrl("shithead")).toBe("/mascot/one-curl.webp");
    expect(avatarUrl("♠")).toBeNull();
    expect(avatarUrl(`upload:${ID}/${TOKEN}`)).toBe(approvedUploadUrl(ID, TOKEN));
  });
  it("the mascot still wins over an upload", () => {
    const up = uploadAvatarValue(ID, TOKEN);
    expect(displayAvatar(ID, up, ID)).toBe("shithead");
    expect(withMascot([{ profile_id: ID, avatar: up }], ID)[0].avatar).toBe("shithead");
    expect(displayAvatar(ID, up, "someone-else")).toBe(up);
  });
});

describe("migration 0018", () => {
  it("guards the upload columns and creates both buckets", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    const sql = readFileSync(path.resolve(__dirname, "../../../supabase/migrations/0018_profile_picture_upload.sql"), "utf8");
    expect(sql).toMatch(/'avatar-pending', 'avatar-pending', false/);
    expect(sql).toMatch(/'avatar-approved', 'avatar-approved', true/);
    expect(sql).toMatch(/guard_avatar_upload_columns/);
    expect(sql).toMatch(/'pending', 'approved', 'rejected'/);
  });
});

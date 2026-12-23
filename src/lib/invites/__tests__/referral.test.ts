import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  REF_ALPHABET,
  REF_CODE_LENGTH,
  decodeRefCookie,
  encodeRefCookie,
  generateRefCode,
  parseRefCode,
  refCookieOptions,
  withRef,
} from "../referral";
import { buildInviteMessage, leagueInviteUrl, roomInviteUrl } from "../share";

describe("generateRefCode", () => {
  it("is the right length and only uses the alphabet, for any byte values", () => {
    for (const fill of [0, 1, 31, 32, 127, 255]) {
      const code = generateRefCode(new Uint8Array(16).fill(fill));
      expect(code).toHaveLength(REF_CODE_LENGTH);
      expect([...code].every((c) => REF_ALPHABET.includes(c))).toBe(true);
      expect(parseRefCode(code)).toBe(code);
    }
  });
  it("is url safe and has no look-alike letters", () => {
    expect(REF_ALPHABET).toHaveLength(32);
    expect(new Set(REF_ALPHABET).size).toBe(32);
    expect(REF_ALPHABET).not.toMatch(/[ilou]/);
    expect(encodeURIComponent(REF_ALPHABET)).toBe(REF_ALPHABET);
  });
  it("differs for different random bytes and needs enough of them", () => {
    const a = generateRefCode(Uint8Array.from({ length: 10 }, (_, i) => i));
    const b = generateRefCode(Uint8Array.from({ length: 10 }, (_, i) => i + 5));
    expect(a).not.toBe(b);
    expect(() => generateRefCode(new Uint8Array(3))).toThrow();
  });
});

describe("parseRefCode", () => {
  it("accepts exactly a code (any case, trimmed) and returns it in lower case", () => {
    expect(parseRefCode("ABCDEFGH23")).toBe("abcdefgh23");
    expect(parseRefCode(" abcdefgh23 ")).toBe("abcdefgh23");
  });
  it("refuses everything else without throwing", () => {
    for (const bad of [
      undefined, null, 5, {}, [], "", "short", "abcdefgh234", "abcdefgh2", "abcdefgh2i", "abcdefgh2!", "abcd efgh2",
      "abcdefgh2\n", "../../x/y/zz", "<script>1", "a".repeat(500),
    ]) {
      expect(parseRefCode(bad)).toBeNull();
    }
  });
});

describe("cookie helpers", () => {
  it("round-trips a code and never stores anything else", () => {
    expect(decodeRefCookie(encodeRefCookie("ABCDEFGH23"))).toBe("abcdefgh23");
    expect(encodeRefCookie("not a code")).toBeNull();
    expect(decodeRefCookie("%E0%A4%A")).toBeNull();
    expect(decodeRefCookie(undefined)).toBeNull();
    expect(decodeRefCookie('{"r":"abcdefgh23"}')).toBeNull();
  });
  it("is httpOnly, lax, site wide, thirty days; secure only in production; maxAge 0 clears", () => {
    expect(refCookieOptions(true)).toEqual({ httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 2592000 });
    expect(refCookieOptions(false).secure).toBe(false);
    expect(refCookieOptions(true, 0).maxAge).toBe(0);
  });
});

describe("withRef", () => {
  const code = "abcdefgh23";
  it("adds ref as the only parameter, with ? or &", () => {
    expect(withRef("https://x.eu/room/abc", code)).toBe("https://x.eu/room/abc?ref=abcdefgh23");
    expect(withRef("/leagues/join?code=abc123abc123", code)).toBe("/leagues/join?code=abc123abc123&ref=abcdefgh23");
    expect(withRef("/room/abc#top", code)).toBe("/room/abc?ref=abcdefgh23#top");
  });
  it("leaves the link alone without a valid code", () => {
    expect(withRef("/room/abc", null)).toBe("/room/abc");
    expect(withRef("/room/abc", "bad")).toBe("/room/abc");
  });
  it("shared link, text and message carry the ref and nothing personal", () => {
    const url = withRef(roomInviteUrl("https://www.shithead.eu", "room-id"), code);
    expect(url).toBe("https://www.shithead.eu/room/room-id?ref=abcdefgh23");
    expect(buildInviteMessage({ kind: "room", inviterName: "Pascal", roomCode: "K7QXBD" }).text).not.toContain(code);
    const league = withRef(leagueInviteUrl("https://x.eu", { id: "L", visibility: "invite_only", inviteCode: "abc123abc123" })!, code);
    expect(league).toBe("https://x.eu/leagues/join?code=abc123abc123&ref=abcdefgh23");
  });
});

describe("migration 0031 (referral codes)", () => {
  const sql = readFileSync(join(process.cwd(), "supabase/migrations/0031_referral_codes.sql"), "utf8");
  it("creates the server-only table idempotently", () => {
    expect(sql).toContain("create table if not exists public.referral_codes");
    expect(sql).toMatch(/profile_id uuid primary key references public\.profiles \(id\) on delete cascade/);
    expect(sql).toMatch(/code text not null unique/);
    expect(sql).toContain("created_at timestamptz not null default now()");
  });
  it("has row level security on, no policies, nothing granted, everything revoked", () => {
    expect(sql).toContain("alter table public.referral_codes enable row level security;");
    expect(sql).toContain("revoke all on table public.referral_codes from anon, authenticated;");
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/\bgrant /i);
  });
  it("never puts the code on profiles", () => {
    expect(sql).not.toMatch(/alter table public\.profiles/i);
  });
});

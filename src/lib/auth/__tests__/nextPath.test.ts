import { describe, expect, it } from "vitest";
import { DEFAULT_NEXT, safeNextPath, withNext } from "../nextPath";

describe("safeNextPath", () => {
  it("accepts ordinary same-origin paths", () => {
    expect(safeNextPath("/room/abc-123")).toBe("/room/abc-123");
    expect(safeNextPath("/leagues/42?tab=board")).toBe("/leagues/42?tab=board");
    expect(safeNextPath("/play")).toBe("/play");
  });
  it("falls back for anything that could leave the site", () => {
    for (const bad of [
      "//evil.com", "/\\evil.com", "https://evil.com", "evil.com", "/a//b",
      "/room/x\nSet-Cookie: a=b", "/room/\u0000", "", " /play", undefined, null, 42,
      "/" + "a".repeat(200),
    ]) expect(safeNextPath(bad)).toBe(DEFAULT_NEXT);
  });
  it("falls back for characters outside printable ASCII", () => {
    for (const bad of ["/room/\u2028x", "/caf\u00e9", "/room/\u0007", "/a\u007fb", "/room/\u{1F600}"])
      expect(safeNextPath(bad)).toBe(DEFAULT_NEXT);
  });
  it("falls back for auth and onboarding routes to avoid loops", () => {
    for (const loop of ["/auth/confirm?x=1", "/login", "/join", "/welcome", "/api/rooms"])
      expect(safeNextPath(loop)).toBe(DEFAULT_NEXT);
  });
});

describe("withNext", () => {
  it("adds next only when it is not the default", () => {
    expect(withNext("/login", "/room/abc")).toBe("/login?next=%2Froom%2Fabc");
    expect(withNext("/join?sent=1", "/room/abc")).toBe("/join?sent=1&next=%2Froom%2Fabc");
    expect(withNext("/login", "/play")).toBe("/login");
    expect(withNext("/login", "//evil.com")).toBe("/login");
  });
});

describe("invite landings survive the sign-up round trip (DEV-589)", () => {
  const room = "/room/0b8f3c2e-1111-4222-8333-444455556666";
  const league = "/leagues/join?code=abc123abc123";
  it("keeps a room and a league join link as next", () => {
    expect(safeNextPath(room)).toBe(room);
    expect(safeNextPath("/leagues/0b8f3c2e-1111-4222-8333-444455556666")).toBe("/leagues/0b8f3c2e-1111-4222-8333-444455556666");
    expect(safeNextPath(league)).toBe(league);
  });
  it("encodes and decodes back to the same path", () => {
    for (const path of [room, league]) {
      const url = new URL(withNext("/join", path), "https://x.eu");
      expect(safeNextPath(url.searchParams.get("next"))).toBe(path);
    }
  });
  it("never carries the referral code (it lives in a cookie)", () => {
    expect(withNext("/join", room)).not.toContain("ref");
  });
});

import { describe, expect, it } from "vitest";
import {
  emailKey,
  escapeLike,
  memberSinceLabel,
  normaliseEmail,
  normaliseSearchName,
  pickMatches,
  type NameMatch,
} from "../findPlayer";
import type { ExistingInvite } from "../invites";

const now = new Date("2026-11-19T12:00:00Z");

describe("normaliseSearchName", () => {
  it("trims, collapses spaces and needs 2 to 40 characters", () => {
    expect(normaliseSearchName("  Old   fart ")).toBe("Old fart");
    expect(normaliseSearchName("a")).toBeNull();
    expect(normaliseSearchName(" a ")).toBeNull();
    expect(normaliseSearchName("ab")).toBe("ab");
    expect(normaliseSearchName("x".repeat(40))).toBe("x".repeat(40));
    expect(normaliseSearchName("x".repeat(41))).toBeNull();
    expect(normaliseSearchName(null)).toBeNull();
    expect(normaliseSearchName(5)).toBeNull();
  });
});

describe("escapeLike", () => {
  it("turns the user's text into an exact pattern", () => {
    expect(escapeLike("a%b_c\\d")).toBe("a\\%b\\_c\\\\d");
    expect(escapeLike("%")).toBe("\\%");
  });
});

describe("normaliseEmail", () => {
  it("trims and lowercases a plausible address", () => {
    expect(normaliseEmail("  Friend@Example.COM ")).toBe("friend@example.com");
  });
  it("rejects bad shapes and long input", () => {
    for (const bad of ["", "nope", "a@b", "a b@c.d", "@x.nl", "a@@b.nl", 5, null]) expect(normaliseEmail(bad)).toBeNull();
    expect(normaliseEmail(`${"a".repeat(250)}@b.nl`)).toBeNull();
  });
});

describe("emailKey", () => {
  it("is a keyed hash: stable, and never the address", () => {
    const k = emailKey("a@b.nl", "secret");
    expect(k).toBe(emailKey("a@b.nl", "secret"));
    expect(k).not.toContain("a@b.nl");
    expect(k).not.toBe(emailKey("a@b.nl", "other"));
    expect(k).not.toBe(emailKey("c@b.nl", "secret"));
  });
});

describe("memberSinceLabel", () => {
  it("is month and year only", () => {
    expect(memberSinceLabel("2026-03-31T23:59:00Z")).toBe("March 2026");
    expect(memberSinceLabel("garbage")).toBe("");
  });
});

describe("pickMatches", () => {
  const m = (id: string, createdAt: string, name: string | null = "Marnie"): NameMatch => ({ id, name, avatar: "marnie", createdAt });
  const none = new Map<string, ExistingInvite>();
  it("drops yourself, members, pending, cooldown and unnamed, keeps declined past the cooldown", () => {
    const invites = new Map<string, ExistingInvite>([
      ["pending", { status: "pending", respondedAt: null }],
      ["cool", { status: "declined", respondedAt: "2026-11-18T12:00:00Z" }],
      ["old", { status: "declined", respondedAt: "2026-11-01T12:00:00Z" }],
    ]);
    const out = pickMatches(
      [
        m("me", "2026-01-01T00:00:00Z"),
        m("member", "2026-01-02T00:00:00Z"),
        m("pending", "2026-01-03T00:00:00Z"),
        m("cool", "2026-01-04T00:00:00Z"),
        m("old", "2026-01-05T00:00:00Z"),
        m("blank", "2026-01-06T00:00:00Z", "  "),
        m("ok", "2026-01-07T00:00:00Z"),
      ],
      "me",
      new Set(["member"]),
      invites,
      now,
    );
    expect(out.map((p) => p.id)).toEqual(["old", "ok"]);
  });
  it("keeps a player whose pending invite has expired (older than 30 days)", () => {
    const invites = new Map<string, ExistingInvite>([
      ["stale", { status: "pending", respondedAt: null, createdAt: "2026-10-01T00:00:00Z" }],
      ["fresh", { status: "pending", respondedAt: null, createdAt: "2026-11-18T00:00:00Z" }],
    ]);
    const out = pickMatches([m("stale", "2026-01-01T00:00:00Z"), m("fresh", "2026-01-02T00:00:00Z")], "me", new Set(), invites, now);
    expect(out.map((p) => p.id)).toEqual(["stale"]);
  });
  it("caps at 5, oldest account first, with month and year only", () => {
    const rows = Array.from({ length: 8 }, (_, i) => m(`p${i}`, `2026-0${8 - i}-15T00:00:00Z`));
    const out = pickMatches(rows, "me", new Set(), none, now);
    expect(out).toHaveLength(5);
    expect(out[0]).toEqual({ id: "p7", name: "Marnie", avatar: "marnie", memberSince: "January 2026" });
    expect(Object.keys(out[0]).sort()).toEqual(["avatar", "id", "memberSince", "name"]);
  });
});

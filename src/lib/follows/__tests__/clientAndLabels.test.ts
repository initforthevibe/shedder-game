import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fetchFriendsPage, fetchSuggestions, followRequest, unfollowRequest } from "../client";
import { countLabel, gamesTogetherLabel, headToHeadHeadline, joinedLabel, levelLabel, playedLabel, winRateLabel } from "../labels";
import { followNotice } from "../notice";

const stub = (res: Partial<Response> | Error) =>
  vi.stubGlobal("fetch", vi.fn(async () => { if (res instanceof Error) throw res; return res as Response; }));

describe("follow requests", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("maps statuses to fixed outcomes and never throws", async () => {
    stub({ ok: true, status: 200 });
    expect(await followRequest("p")).toBe("ok");
    stub({ ok: false, status: 409 });
    expect(await followRequest("p")).toBe("limit");
    stub({ ok: false, status: 404 });
    expect(await followRequest("p")).toBe("gone");
    stub({ ok: false, status: 500 });
    expect(await unfollowRequest("p")).toBe("error");
    stub(new Error("offline"));
    expect(await unfollowRequest("p")).toBe("error");
  });
  it("uses POST to follow and DELETE to unfollow", async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200 }) as Response);
    vi.stubGlobal("fetch", f);
    await followRequest("a b");
    await unfollowRequest("a b");
    expect(f).toHaveBeenNthCalledWith(1, "/api/follows/a%20b", { method: "POST", credentials: "same-origin" });
    expect(f).toHaveBeenNthCalledWith(2, "/api/follows/a%20b", { method: "DELETE", credentials: "same-origin" });
  });
});

describe("list and suggestion fetches", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("returns pages and fixed errors", async () => {
    stub({ ok: true, status: 200, json: async () => ({ rows: [], next: "2026-01-01T00:00:00.000Z" }) });
    expect(await fetchFriendsPage("following", null)).toEqual({ kind: "ok", page: { rows: [], next: "2026-01-01T00:00:00.000Z" } });
    stub({ ok: true, status: 200, json: async () => ({ nope: 1 }) });
    expect(await fetchFriendsPage("followers", "x")).toEqual({ kind: "error" });
    stub({ ok: false, status: 500 });
    expect(await fetchFriendsPage("followers", null)).toEqual({ kind: "error" });
    stub(new Error("x"));
    expect(await fetchSuggestions()).toEqual({ kind: "error" });
    stub({ ok: true, status: 200, json: async () => ({ suggestions: [] }) });
    expect(await fetchSuggestions()).toEqual({ kind: "ok", suggestions: [] });
  });
  it("sends the tab and cursor", async () => {
    const f = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ rows: [], next: null }) }) as unknown as Response);
    vi.stubGlobal("fetch", f);
    await fetchFriendsPage("followers", "2026-11-19T10:00:00.000Z");
    expect(String((f.mock.calls[0] as unknown[])[0])).toBe("/api/follows?tab=followers&before=2026-11-19T10%3A00%3A00.000Z");
  });
});

describe("labels", () => {
  it("formats the small texts", () => {
    expect(levelLabel(4)).toBe("Level 4");
    expect(levelLabel(null)).toBeNull();
    expect(playedLabel("2026-11-17T20:00:00Z")).toBe("Played November 2026");
    expect(playedLabel("bad")).toBeNull();
    expect(joinedLabel("2026-03-14T09:30:00Z")).toBe("Joined March 2026");
    expect(joinedLabel("bad")).toBe("Joined a while ago");
    expect(winRateLabel(40)).toBe("40%");
    expect(winRateLabel(null)).toBe("-");
    expect(gamesTogetherLabel(1)).toBe("1 game together");
    expect(gamesTogetherLabel(7)).toBe("7 games together");
    expect(countLabel(0)).toBe("0");
    expect(countLabel(null)).toBe("-");
  });
  it("words the head to head verdict", () => {
    const h = { games: 2, yourWins: 0, theirWins: 0, aheadYou: 0, aheadThem: 0 };
    expect(headToHeadHeadline({ ...h, leader: "you" }, "Ada")).toBe("You finish ahead more often");
    expect(headToHeadHeadline({ ...h, leader: "them" }, "Ada")).toBe("Ada finishes ahead more often");
    expect(headToHeadHeadline({ ...h, leader: "even" }, "Ada")).toBe("Dead even");
  });
  it("has fixed notices that never carry server text", () => {
    expect(followNotice("limit")).toContain("500");
    expect(followNotice("gone")).toContain("played with");
    expect(followNotice("error")).toBeTruthy();
  });
});

describe("migration 0025", () => {
  const sql = readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/0025_follows.sql"), "utf8");
  it("is a server-only table: RLS on, no policy, browser roles revoked, cascades", () => {
    expect(sql).toMatch(/alter table public\.follows enable row level security/i);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).toMatch(/revoke all on table public\.follows from anon, authenticated/i);
    expect(sql).toMatch(/primary key \(follower_id, followee_id\)/i);
    expect(sql).toMatch(/check \(follower_id <> followee_id\)/i);
    expect((sql.match(/on delete cascade/gi) ?? []).length).toBe(2);
    expect(sql).toMatch(/create table if not exists/i);
  });
  it("does not touch the analytics schema", () => {
    expect(sql).not.toMatch(/analytics\./i);
  });
});

describe("analytics stays clear of follows", () => {
  it("no follower ids or counts in the browser event catalogue", () => {
    const events = readFileSync(path.resolve(__dirname, "../../analytics/events.ts"), "utf8");
    expect(events).not.toMatch(/follow/i);
  });
});

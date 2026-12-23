import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPlayerCard, gamesPlayedLabel, memberSinceLabel } from "@/lib/game/playerCardClient";

describe("labels", () => {
  it("formats member since as month and year in Amsterdam time", () => {
    expect(memberSinceLabel("2026-11-19T10:00:00Z")).toBe("November 2026");
    // 23:30 UTC on 30 Nov is already December in Amsterdam.
    expect(memberSinceLabel("2026-11-30T23:30:00Z")).toBe("December 2026");
    expect(memberSinceLabel("nope")).toBe("");
  });
  it("pluralises games played", () => {
    expect(gamesPlayedLabel(0)).toBe("0 games played");
    expect(gamesPlayedLabel(1)).toBe("1 game played");
    expect(gamesPlayedLabel(42)).toBe("42 games played");
  });
});

describe("fetchPlayerCard", () => {
  afterEach(() => vi.unstubAllGlobals());
  const signal = new AbortController().signal;
  const stub = (res: Partial<Response> | Error) =>
    vi.stubGlobal("fetch", vi.fn(async () => { if (res instanceof Error) throw res; return res as Response; }));

  it("maps 404 to gone, other failures and bad bodies to error, and never throws", async () => {
    stub({ status: 404, ok: false });
    expect(await fetchPlayerCard("p", signal)).toEqual({ kind: "gone" });
    stub({ status: 500, ok: false });
    expect(await fetchPlayerCard("p", signal)).toEqual({ kind: "error" });
    stub({ status: 200, ok: true, json: async () => ({ hello: 1 }) });
    expect(await fetchPlayerCard("p", signal)).toEqual({ kind: "error" });
    stub(new Error("offline"));
    expect(await fetchPlayerCard("p", signal)).toEqual({ kind: "error" });
  });
  it("returns the card on success", async () => {
    const card = { name: "Ada", avatar: "frog", memberSince: "2026-01-01T00:00:00Z", gamesPlayed: 2, achievements: [] };
    stub({ status: 200, ok: true, json: async () => card });
    expect(await fetchPlayerCard("p", signal)).toEqual({ kind: "ok", card });
  });
});

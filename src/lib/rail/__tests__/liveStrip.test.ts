import { describe, expect, it } from "vitest";
import type { LiveGame } from "../liveNow";
import {
  isViewerSeated, liveStripAfter, parseLiveBody, railSourceOf, watchHref, watchableGames, watchingLabel,
} from "../liveStrip";

const game = (id: string, ids: string[], watchers = 0): LiveGame => ({
  gameId: id,
  startedAt: "2026-11-20T20:00:00Z",
  players: ids.map((p) => ({ profileId: p, name: p, avatar: "frog" })),
  ruleset: { label: "Standard rules", level: "beginner" },
  watchers,
});

describe("liveStripAfter", () => {
  const shown = [game("g1", ["a", "b"])];
  it("replaces the list on success", () => {
    expect(liveStripAfter(null, { ok: true, games: shown })).toBe(shown);
    expect(liveStripAfter(shown, { ok: true, games: [] })).toEqual([]);
  });
  it("hides the strip on 401, 404 and 429: never an error for a non-member", () => {
    for (const status of [401, 404, 429]) expect(liveStripAfter(shown, { ok: false, status })).toBeNull();
  });
  it("keeps what is on screen through a hiccup", () => {
    expect(liveStripAfter(shown, { ok: false, status: 500 })).toBe(shown);
    expect(liveStripAfter(shown, { ok: false, status: "network" })).toBe(shown);
    expect(liveStripAfter(null, { ok: false, status: "network" })).toBeNull();
  });
});

describe("parseLiveBody", () => {
  it("reads the API shape and drops what is broken", () => {
    const body = {
      games: [
        { gameId: "g1", startedAt: "t", players: [{ profileId: "a", name: "A", avatar: "frog" }], ruleset: { label: "Advanced rules", level: "expert" }, watchers: 3 },
        { gameId: "g2", players: [], ruleset: { label: "x", level: "beginner" }, watchers: 1 },
        { players: [{ profileId: "a", name: "A" }], ruleset: { label: "x" } },
      ],
    };
    const games = parseLiveBody(body)!;
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({ gameId: "g1", watchers: 3, ruleset: { label: "Advanced rules", level: "expert" } });
    expect(parseLiveBody(null)).toBeNull();
    expect(parseLiveBody({ games: "no" })).toBeNull();
  });
});

describe("watching your own game", () => {
  it("leaves a game the viewer sits at out of the strip", () => {
    const games = [game("g1", ["me", "b"]), game("g2", ["c", "d"])];
    expect(isViewerSeated(games[0], "me")).toBe(true);
    expect(watchableGames(games, "me").map((g) => g.gameId)).toEqual(["g2"]);
    expect(watchableGames(games, "someone-else")).toHaveLength(2);
  });
});

describe("watch link and labels", () => {
  it("tags the watch page with the strip as its source, with no room id", () => {
    expect(watchHref("L", "G")).toBe("/leagues/L/watch/G?src=live_strip");
  });
  it("reads the source for rail_started", () => {
    expect(railSourceOf("live_strip")).toBe("live_strip");
    expect(railSourceOf(undefined)).toBe("link");
    expect(railSourceOf("other")).toBe("link");
    expect(railSourceOf(["live_strip"])).toBe("link");
  });
  it("hides the watcher count at zero", () => {
    expect(watchingLabel(0)).toBeNull();
    expect(watchingLabel(1)).toBe("1 watching");
    expect(watchingLabel(12)).toBe("12 watching");
  });
});

import { describe, expect, it } from "vitest";
import { aggregateLeaderboard, REMOVED_ROW_ID, type ResultRow } from "../aggregate";
import { rankLeaderboard } from "../ranking";
import { buildLeaderboardRows } from "../view";

const r = (profile_id: string | null, position: number, points: number, was_shithead = false): ResultRow => ({
  profile_id,
  position,
  points,
  was_shithead,
});

const profiles = new Map([
  ["a", { display_name: "Ann", avatar: "frog" }],
  ["b", { display_name: "Bob", avatar: "gorilla" }],
]);

describe("aggregateLeaderboard", () => {
  it("sums per player and counts wins and shithead finishes", () => {
    const out = aggregateLeaderboard([r("a", 1, 4), r("a", 3, 1), r("b", 4, 0, true)], profiles);
    const a = out.find((x) => x.profileId === "a")!;
    expect(a).toMatchObject({ displayName: "Ann", points: 5, games: 2, wins: 1, shitheadCount: 0 });
    expect(out.find((x) => x.profileId === "b")).toMatchObject({ shitheadCount: 1, games: 1 });
  });

  it("combines removed players (null id or unknown profile) into one row without a name", () => {
    const out = aggregateLeaderboard([r(null, 1, 4), r("ghost", 2, 2), r("a", 3, 1)], profiles);
    expect(out).toHaveLength(2);
    const removed = out.find((x) => x.profileId === REMOVED_ROW_ID)!;
    expect(removed).toMatchObject({ displayName: null, avatar: null, points: 6, games: 2, wins: 1 });
  });

  it("ranks correctly with removed players mixed in and shows them as Removed player", () => {
    const rows = rankLeaderboard(
      aggregateLeaderboard([r(null, 1, 4), r(null, 1, 4), r("a", 1, 4), r("b", 2, 2)], profiles),
    );
    expect(rows.map((x) => [x.profileId, x.rank])).toEqual([
      [REMOVED_ROW_ID, 1],
      ["a", 2],
      ["b", 3],
    ]);
    const views = buildLeaderboardRows(rows, "a");
    expect(views[0].name).toBe("Removed player");
    expect(views[0].avatar).toBeNull();
    expect(views[1]).toMatchObject({ name: "Ann", isMe: true });
  });

  it("lists a removed row after a named player level on every rung", () => {
    const rows = rankLeaderboard(aggregateLeaderboard([r(null, 1, 4), r("a", 1, 4)], profiles));
    expect(rows.map((x) => x.profileId)).toEqual(["a", REMOVED_ROW_ID]);
    expect(rows.map((x) => x.rank)).toEqual([1, 1]);
  });

  it("returns nothing for no results", () => {
    expect(aggregateLeaderboard([], profiles)).toEqual([]);
  });
});

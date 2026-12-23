import { describe, expect, it } from "vitest";
import { rankLeaderboard, type RankableRow } from "../ranking";

const row = (id: string, over: Partial<RankableRow> = {}): RankableRow => ({
  profileId: id,
  displayName: id,
  points: 10,
  games: 5,
  wins: 2,
  shitheadCount: 1,
  ...over,
});

const ids = (rows: { profileId: string }[]) => rows.map((r) => r.profileId);

describe("rankLeaderboard", () => {
  it("returns nothing for no rows and ranks a single row first, not tied", () => {
    expect(rankLeaderboard([])).toEqual([]);
    const [only] = rankLeaderboard([row("a")]);
    expect(only.rank).toBe(1);
    expect(only.tied).toBe(false);
  });

  it("rung 1: more points wins, even against fewer shitheads and more wins", () => {
    const out = rankLeaderboard([
      row("low", { points: 9, shitheadCount: 0, wins: 9, games: 1 }),
      row("high", { points: 10, shitheadCount: 5, wins: 0, games: 50 }),
    ]);
    expect(ids(out)).toEqual(["high", "low"]);
    expect(out.map((r) => r.rank)).toEqual([1, 2]);
  });

  it("rung 2: level on points, fewer shithead finishes wins", () => {
    const out = rankLeaderboard([
      row("more-shit", { shitheadCount: 3, wins: 9, games: 1 }),
      row("less-shit", { shitheadCount: 1, wins: 0, games: 50 }),
    ]);
    expect(ids(out)).toEqual(["less-shit", "more-shit"]);
    expect(out.map((r) => r.rank)).toEqual([1, 2]);
  });

  it("rung 3: level on points and shitheads, more wins wins", () => {
    const out = rankLeaderboard([
      row("few-wins", { wins: 1, games: 1 }),
      row("many-wins", { wins: 4, games: 50 }),
    ]);
    expect(ids(out)).toEqual(["many-wins", "few-wins"]);
    expect(out.map((r) => r.rank)).toEqual([1, 2]);
  });

  it("rung 4: level on the first three, fewer games played wins", () => {
    const out = rankLeaderboard([row("many-games", { games: 8 }), row("few-games", { games: 4 })]);
    expect(ids(out)).toEqual(["few-games", "many-games"]);
    expect(out.map((r) => r.rank)).toEqual([1, 2]);
    expect(out.every((r) => !r.tied)).toBe(true);
  });

  it("a full tie shares a rank, ordered by name case-insensitively", () => {
    const out = rankLeaderboard([
      row("p1", { displayName: "zoe" }),
      row("p2", { displayName: "Adam" }),
      row("p3", { displayName: "bea" }),
    ]);
    expect(out.map((r) => r.displayName)).toEqual(["Adam", "bea", "zoe"]);
    expect(out.map((r) => r.rank)).toEqual([1, 1, 1]);
    expect(out.every((r) => r.tied)).toBe(true);
  });

  it("the rank after a tie skips (1, 2, 2, 4)", () => {
    const out = rankLeaderboard([
      row("a", { points: 20 }),
      row("b", { points: 10, displayName: "B" }),
      row("c", { points: 10, displayName: "C" }),
      row("d", { points: 5 }),
    ]);
    expect(ids(out)).toEqual(["a", "b", "c", "d"]);
    expect(out.map((r) => r.rank)).toEqual([1, 2, 2, 4]);
    expect(out.map((r) => r.tied)).toEqual([false, true, true, false]);
  });

  it("handles a three-way tie in the middle (1, 2, 2, 2, 5)", () => {
    const out = rankLeaderboard([
      row("top", { points: 30 }),
      row("x", { displayName: "x" }),
      row("y", { displayName: "y" }),
      row("z", { displayName: "z" }),
      row("last", { points: 1 }),
    ]);
    expect(out.map((r) => r.rank)).toEqual([1, 2, 2, 2, 5]);
    expect(out.map((r) => r.tied)).toEqual([false, true, true, true, false]);
  });

  it("two tied groups rank independently (1, 1, 3, 3)", () => {
    const out = rankLeaderboard([
      row("a", { points: 9, displayName: "a" }),
      row("b", { points: 9, displayName: "b" }),
      row("c", { points: 4, displayName: "c" }),
      row("d", { points: 4, displayName: "d" }),
    ]);
    expect(out.map((r) => r.rank)).toEqual([1, 1, 3, 3]);
  });

  it("compares names ignoring case and accents", () => {
    const out = rankLeaderboard([
      row("z", { displayName: "Zoe" }),
      row("e", { displayName: "\u00c9mile" }),
      row("f", { displayName: "Frank" }),
      row("a", { displayName: "adam" }),
    ]);
    expect(out.map((r) => r.displayName)).toEqual(["adam", "\u00c9mile", "Frank", "Zoe"]);
  });

  it("lists rows with no display name after named ones in a tie", () => {
    const out = rankLeaderboard([
      row("n1", { displayName: null }),
      row("named", { displayName: "Mo" }),
    ]);
    expect(ids(out)).toEqual(["named", "n1"]);
    expect(out.map((r) => r.rank)).toEqual([1, 1]);
  });

  it("does not depend on input order", () => {
    const rows = [
      row("a", { points: 12 }),
      row("b", { points: 10, wins: 3, displayName: "B" }),
      row("c", { points: 10, wins: 3, displayName: "C" }),
      row("d", { points: 10, wins: 1 }),
      row("e", { points: 3, shitheadCount: 0 }),
    ];
    const expected = rankLeaderboard(rows);
    for (const shuffled of [
      [...rows].reverse(),
      [rows[3], rows[0], rows[4], rows[2], rows[1]],
      [rows[2], rows[4], rows[1], rows[3], rows[0]],
    ]) {
      expect(rankLeaderboard(shuffled)).toEqual(expected);
    }
  });

  it("does not mutate its input and keeps extra fields", () => {
    const input = [
      { ...row("b", { points: 1 }), avatar: "gorilla" },
      { ...row("a", { points: 2 }), avatar: "owl" },
    ];
    const copy = JSON.parse(JSON.stringify(input));
    const out = rankLeaderboard(input);
    expect(input).toEqual(copy);
    expect(out[0].avatar).toBe("owl");
  });
});

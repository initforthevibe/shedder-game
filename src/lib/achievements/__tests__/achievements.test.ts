import { describe, expect, it } from "vitest";
import { dayKey, dayNumber, monthKey } from "../time";
import { levelForXp, levelProgress, xpAtLevel, xpForGame } from "../xp";
import { dayStreak, winStreak } from "../streaks";
import { monthAwards, type PoolResult } from "../months";
import { buildAchievements } from "../evaluate";

const ME = "me";
const NOW = new Date("2026-11-18T10:00:00Z");

let n = 0;
function res(profileId: string | null, finishedAt: string, position: number, over: Partial<PoolResult> = {}): PoolResult {
  n += 1;
  return {
    gameId: `g${n}`,
    profileId,
    position,
    points: [4, 2, 1, 0][position - 1] ?? 0,
    wasShithead: false,
    finishedAt,
    ...over,
  };
}

describe("time", () => {
  it("uses Amsterdam calendar days, not UTC", () => {
    // 23:30 UTC on 30 Nov is already 1 Dec in Amsterdam (UTC+1).
    expect(dayKey("2026-11-30T23:30:00Z")).toBe("2026-12-01");
    expect(monthKey("2026-11-30T23:30:00Z")).toBe("2026-12");
    // Summer: 22:30 UTC on 31 Jul is 1 Aug (UTC+2).
    expect(monthKey("2026-07-31T22:30:00Z")).toBe("2026-08");
    expect(monthKey("2026-07-31T21:30:00Z")).toBe("2026-07");
  });
  it("counts days across a DST change as consecutive", () => {
    expect(dayNumber("2026-03-29") - dayNumber("2026-03-28")).toBe(1);
    expect(dayNumber("2026-10-26") - dayNumber("2026-10-25")).toBe(1);
  });
  it("throws on an invalid date", () => {
    expect(() => dayKey("nope")).toThrow();
  });
});

describe("xp and levels", () => {
  it("pays 10 per game plus 10 per point", () => {
    expect([4, 2, 1, 0].map(xpForGame)).toEqual([50, 30, 20, 10]);
    expect(xpForGame(-3)).toBe(10);
  });
  it("starts level 1 at 0 and keeps the curve consistent", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(-5)).toBe(1);
    expect(levelForXp(49)).toBe(1);
    expect(levelForXp(50)).toBe(2);
    expect(levelForXp(199)).toBe(2);
    expect(levelForXp(200)).toBe(3);
    for (let xp = 0; xp < 20000; xp += 7) {
      const l = levelForXp(xp);
      expect(xpAtLevel(l)).toBeLessThanOrEqual(xp);
      expect(xpAtLevel(l + 1)).toBeGreaterThan(xp);
    }
  });
  it("reports progress inside a level", () => {
    const p = levelProgress(125);
    expect(p).toMatchObject({ level: 2, into: 75, span: 150, fraction: 0.5 });
    expect(levelProgress(0).fraction).toBe(0);
  });
});

describe("streaks", () => {
  const g = (id: string, at: string, position: number) => ({ gameId: id, finishedAt: at, position });
  it("counts consecutive wins in play order, whatever the input order", () => {
    const games = [
      g("c", "2026-11-03T10:00:00Z", 1),
      g("a", "2026-11-01T10:00:00Z", 1),
      g("b", "2026-11-02T10:00:00Z", 1),
      g("d", "2026-11-04T10:00:00Z", 2),
      g("e", "2026-11-05T10:00:00Z", 1),
    ];
    expect(winStreak(games)).toEqual({ current: 1, best: 3 });
  });
  it("breaks a same-instant tie by game id", () => {
    const games = [g("b", "2026-11-01T10:00:00Z", 2), g("a", "2026-11-01T10:00:00Z", 1)];
    expect(winStreak(games)).toEqual({ current: 0, best: 1 });
  });
  it("has no streak without games", () => {
    expect(winStreak([])).toEqual({ current: 0, best: 0 });
    expect(dayStreak([], NOW)).toEqual({ current: 0, best: 0 });
  });
  it("counts days in a row once per day and keeps a run alive until a day is missed", () => {
    const games = [
      g("1", "2026-11-15T09:00:00Z", 1),
      g("2", "2026-11-15T20:00:00Z", 1),
      g("3", "2026-11-16T09:00:00Z", 3),
      g("4", "2026-11-17T09:00:00Z", 3),
    ];
    expect(dayStreak(games, NOW)).toEqual({ current: 3, best: 3 }); // last day is yesterday
    expect(dayStreak(games, new Date("2026-11-19T10:00:00Z"))).toEqual({ current: 0, best: 3 });
  });
  it("splits runs on a gap and finds the best", () => {
    const games = [
      g("1", "2026-11-01T09:00:00Z", 1),
      g("2", "2026-11-02T09:00:00Z", 1),
      g("3", "2026-11-03T09:00:00Z", 1),
      g("4", "2026-11-10T09:00:00Z", 1),
      g("5", "2026-11-18T09:00:00Z", 1),
    ];
    expect(dayStreak(games, NOW)).toEqual({ current: 1, best: 3 });
  });
  it("judges the day in Amsterdam time", () => {
    // 23:30 UTC on the 16th is the 17th in Amsterdam, so these two are consecutive days with the next one.
    const games = [g("1", "2026-11-16T09:00:00Z", 1), g("2", "2026-11-16T23:30:00Z", 1), g("3", "2026-11-18T09:00:00Z", 1)];
    expect(dayStreak(games, NOW)).toEqual({ current: 3, best: 3 });
  });
});

/** `perPlayer` games for each of `players` in October 2026, with set positions. */
function october(rows: { id: string; positions: number[]; shithead?: number }[]): PoolResult[] {
  const out: PoolResult[] = [];
  for (const { id, positions, shithead = 0 } of rows) {
    positions.forEach((p, i) => {
      out.push(res(id, `2026-10-${String(10 + i).padStart(2, "0")}T12:00:00Z`, p, { wasShithead: i < shithead }));
    });
  }
  return out;
}

describe("monthAwards", () => {
  it("gives the month win to the top of the ladder in a closed month", () => {
    const pool = october([
      { id: ME, positions: [1, 1, 1, 2, 1] }, // 18 points
      { id: "x", positions: [2, 2, 2, 1, 2] }, // 10
    ]);
    expect(monthAwards(pool, ME, NOW)).toEqual([{ month: "2026-10", kind: "monthWin" }]);
    expect(monthAwards(pool, "x", NOW)).toEqual([]);
  });
  it("ignores the current month", () => {
    const pool = [1, 2, 3, 4, 5].flatMap((d) => [
      res(ME, `2026-11-0${d}T12:00:00Z`, 1),
      res("x", `2026-11-0${d}T12:00:00Z`, 2),
    ]);
    expect(monthAwards(pool, ME, NOW)).toEqual([]);
  });
  it("needs 5 games each and two qualifying players", () => {
    expect(monthAwards(october([{ id: ME, positions: [1, 1, 1, 1] }, { id: "x", positions: [2, 2, 2, 2] }]), ME, NOW)).toEqual([]);
    expect(monthAwards(october([{ id: ME, positions: [1, 1, 1, 1, 1] }, { id: "x", positions: [2, 2] }]), ME, NOW)).toEqual([]);
  });
  it("lets players level on the whole ladder share the win", () => {
    const pool = october([
      { id: ME, positions: [1, 2, 1, 2, 1] },
      { id: "x", positions: [1, 2, 1, 2, 1] },
    ]);
    expect(monthAwards(pool, ME, NOW)).toContainEqual({ month: "2026-10", kind: "monthWin" });
    expect(monthAwards(pool, "x", NOW)).toContainEqual({ month: "2026-10", kind: "monthWin" });
  });
  it("gives Shithead of the month to the most shithead finishes, at least two", () => {
    const pool = october([
      { id: ME, positions: [4, 4, 4, 1, 1], shithead: 3 },
      { id: "x", positions: [1, 1, 1, 4, 4], shithead: 2 },
    ]);
    expect(monthAwards(pool, ME, NOW)).toContainEqual({ month: "2026-10", kind: "shitheadOfMonth" });
    expect(monthAwards(pool, "x", NOW)).not.toContainEqual({ month: "2026-10", kind: "shitheadOfMonth" });
    const one = october([
      { id: ME, positions: [4, 1, 1, 1, 1], shithead: 1 },
      { id: "x", positions: [1, 1, 1, 1, 4], shithead: 0 },
    ]);
    expect(monthAwards(one, ME, NOW).some((a) => a.kind === "shitheadOfMonth")).toBe(false);
  });
  it("skips removed players and splits months at Amsterdam midnight", () => {
    const pool = [
      ...october([{ id: ME, positions: [1, 1, 1, 1, 1] }, { id: "x", positions: [2, 2, 2, 2, 2] }]),
      ...[1, 2, 3, 4, 5].map((i) => res(null, `2026-10-1${i}T12:00:00Z`, 3)),
    ];
    expect(monthAwards(pool, ME, NOW)).toEqual([{ month: "2026-10", kind: "monthWin" }]);
    // A game at 23:30 UTC on 31 Oct belongs to November in Amsterdam, which is still open.
    const edge = [res(ME, "2026-10-31T23:30:00Z", 1), res("x", "2026-10-31T23:30:00Z", 2)];
    expect(monthAwards(edge, ME, NOW)).toEqual([]);
  });
});

describe("buildAchievements", () => {
  const done = { avatarPicked: true, onboarded: true };
  const byId = (d: ReturnType<typeof buildAchievements>, id: string) => d.achievements.find((a) => a.id === id)!;

  it("is empty and honest for a new player", () => {
    const d = buildAchievements([], ME, { avatarPicked: false, onboarded: false }, NOW);
    expect(d).toMatchObject({ games: 0, wins: 0, xp: 0 });
    expect(d.level.level).toBe(1);
    expect(d.achievements.every((a) => !a.earned)).toBe(true);
    expect(byId(d, "profileComplete").progress).toEqual({ current: 0, target: 2 });
  });
  it("needs both a character and the welcome steps for the profile", () => {
    expect(byId(buildAchievements([], ME, { avatarPicked: true, onboarded: false }, NOW), "profileComplete").earned).toBe(false);
    expect(byId(buildAchievements([], ME, done, NOW), "profileComplete").earned).toBe(true);
  });
  it("only counts this player's own rows for totals and XP", () => {
    const pool = [res(ME, "2026-11-10T10:00:00Z", 1), res("x", "2026-11-10T10:00:00Z", 2), res(null, "2026-11-10T10:00:00Z", 3)];
    const d = buildAchievements(pool, ME, done, NOW);
    expect(d).toMatchObject({ games: 1, wins: 1, xp: 50 });
    expect(byId(d, "firstWin").earned).toBe(true);
    expect(byId(d, "regular").progress).toEqual({ current: 1, target: 25 });
  });
  it("earns streak and count achievements and caps progress at the target", () => {
    const pool = [1, 2, 3, 4].map((i) => res(ME, `2026-11-0${i}T10:00:00Z`, 1));
    const d = buildAchievements(pool, ME, done, NOW);
    expect(byId(d, "winStreak3").earned).toBe(true);
    expect(byId(d, "dayStreak3").earned).toBe(true);
    expect(byId(d, "winStreak3").progress).toEqual({ current: 3, target: 3 });
    expect(d.shitheadCount).toBe(0);
  });
  it("carries month titles with a count", () => {
    const pool = october([
      { id: ME, positions: [1, 1, 1, 1, 1] },
      { id: "x", positions: [2, 2, 2, 2, 2] },
    ]);
    const d = buildAchievements(pool, ME, done, NOW);
    expect(byId(d, "monthWin")).toMatchObject({ earned: true, count: 1 });
    expect(byId(d, "shitheadOfMonth")).toMatchObject({ earned: false, count: 0 });
  });
});

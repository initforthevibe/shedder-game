import { describe, expect, it } from "vitest";
import { buildAchievements, monthEndInstant, mostRecent, type Achievement } from "../evaluate";
import type { PoolResult } from "../months";
import { dayStreakReachedAt, winStreakReachedAt } from "../streaks";
import { buildPlayerCard, mayLookUp, type CardProfileRow } from "../playerCard";

const ME = "me";
const NOW = new Date("2026-11-18T10:00:00Z");
let n = 0;
function res(profileId: string | null, finishedAt: string, position: number): PoolResult {
  n += 1;
  return { gameId: `e${String(n).padStart(3, "0")}`, profileId, position, points: [4, 2, 1, 0][position - 1] ?? 0, wasShithead: false, finishedAt };
}
const dressed = { avatarPicked: true, onboarded: true, onboardedAt: "2026-09-01T08:00:00Z" };
const byId = (list: Achievement[], id: string) => list.find((a) => a.id === id)!;

function ach(id: string, earnedAt: string | null, earned = true): Achievement {
  return { id: id as Achievement["id"], name: id, description: "", earned, progress: null, count: earned ? 1 : 0, earnedAt };
}

describe("earnedAt", () => {
  it("is null for anything not earned", () => {
    const d = buildAchievements([], ME, { avatarPicked: false, onboarded: false }, NOW);
    expect(d.achievements.every((a) => a.earnedAt === null)).toBe(true);
  });

  it("uses the finish time of the game that crossed the threshold", () => {
    const pool = [
      res(ME, "2026-10-01T12:00:00Z", 3),
      res(ME, "2026-10-02T12:00:00Z", 1),
      res(ME, "2026-10-03T12:00:00Z", 1),
      res(ME, "2026-10-04T12:00:00Z", 1),
    ];
    const a = buildAchievements(pool, ME, dressed, NOW).achievements;
    expect(byId(a, "firstGame").earnedAt).toBe("2026-10-01T12:00:00Z");
    expect(byId(a, "firstWin").earnedAt).toBe("2026-10-02T12:00:00Z");
    expect(byId(a, "winStreak3").earnedAt).toBe("2026-10-04T12:00:00Z");
    expect(byId(a, "dayStreak3").earnedAt).toBe("2026-10-03T12:00:00Z");
    expect(byId(a, "regular").earnedAt).toBeNull();
  });

  it("takes Fully dressed from onboarded_at, and null without it", () => {
    expect(byId(buildAchievements([], ME, dressed, NOW).achievements, "profileComplete").earnedAt).toBe("2026-09-01T08:00:00Z");
    const noTime = { avatarPicked: true, onboarded: true };
    const a = byId(buildAchievements([], ME, noTime, NOW).achievements, "profileComplete");
    expect(a.earned).toBe(true);
    expect(a.earnedAt).toBeNull();
  });

  it("dates a monthly title at the end of its month (the latest one)", () => {
    const pool = [1, 2, 3, 4, 5].flatMap((d) => [
      res(ME, `2026-10-0${d}T12:00:00Z`, 1),
      res("x", `2026-10-0${d}T12:00:00Z`, 2),
    ]);
    const a = buildAchievements(pool, ME, dressed, NOW).achievements;
    expect(byId(a, "monthWin").earnedAt).toBe("2026-11-01T00:00:00.000Z");
    expect(monthEndInstant("2026-12")).toBe("2027-01-01T00:00:00.000Z");
  });

  it("finds when streaks were first reached", () => {
    const games = [1, 1, 2, 1, 1, 1].map((p, i) => ({ gameId: `s${i}`, position: p, finishedAt: `2026-10-0${i + 1}T12:00:00Z` }));
    expect(winStreakReachedAt(games, 3)).toBe("2026-10-06T12:00:00Z");
    expect(winStreakReachedAt(games, 4)).toBeNull();
    const days = [
      { gameId: "a", position: 1, finishedAt: "2026-10-01T10:00:00Z" },
      { gameId: "b", position: 1, finishedAt: "2026-10-01T12:00:00Z" },
      { gameId: "c", position: 1, finishedAt: "2026-10-02T10:00:00Z" },
      { gameId: "d", position: 1, finishedAt: "2026-10-03T09:00:00Z" },
      { gameId: "e", position: 1, finishedAt: "2026-10-03T11:00:00Z" },
    ];
    expect(dayStreakReachedAt(days, 3)).toBe("2026-10-03T09:00:00Z");
    expect(dayStreakReachedAt(days.slice(0, 2), 3)).toBeNull();
  });
});

describe("mostRecent", () => {
  it("orders newest first, drops unearned, limits to n", () => {
    const list = [
      ach("a", "2026-01-01T00:00:00Z"),
      ach("b", "2026-03-01T00:00:00Z"),
      ach("c", "2026-02-01T00:00:00Z"),
      ach("d", "2026-04-01T00:00:00Z", false),
      ach("e", "2026-05-01T00:00:00Z"),
    ];
    expect(mostRecent(list, 3).map((a) => a.id)).toEqual(["e", "b", "c"]);
  });
  it("breaks ties by id and puts unknown times last", () => {
    const list = [ach("z", "2026-01-01T00:00:00Z"), ach("m", null), ach("b", "2026-01-01T00:00:00Z")];
    expect(mostRecent(list, 3).map((a) => a.id)).toEqual(["b", "z", "m"]);
  });
  it("returns fewer than n when fewer are earned, and nothing for 0", () => {
    expect(mostRecent([ach("a", "2026-01-01T00:00:00Z")], 3)).toHaveLength(1);
    expect(mostRecent([], 3)).toEqual([]);
    expect(mostRecent([ach("a", "2026-01-01T00:00:00Z")], 0)).toEqual([]);
  });
  it("does not change its input", () => {
    const list = [ach("a", "2026-01-01T00:00:00Z"), ach("b", "2026-02-01T00:00:00Z")];
    mostRecent(list, 2);
    expect(list.map((a) => a.id)).toEqual(["a", "b"]);
  });
});

describe("player card", () => {
  const profile: CardProfileRow = {
    id: "11111111-1111-1111-1111-111111111111",
    display_name: " Ada ",
    avatar: "gorilla",
    avatar_upload_status: null,
    avatar_upload_token: null,
    created_at: "2026-02-03T10:00:00Z",
  };
  it("allows yourself or a seat-mate only", () => {
    expect(mayLookUp("a", "a", false)).toBe(true);
    expect(mayLookUp("a", "b", true)).toBe(true);
    expect(mayLookUp("a", "b", false)).toBe(false);
  });
  it("carries only name, avatar, member since, games and the three newest achievements", () => {
    const pool = [res(ME, "2026-10-01T12:00:00Z", 1), res(ME, "2026-10-02T12:00:00Z", 1), res(ME, "2026-10-03T12:00:00Z", 1)];
    const data = buildAchievements(pool, ME, dressed, NOW);
    const card = buildPlayerCard(profile, data)!;
    expect(Object.keys(card).sort()).toEqual(["achievements", "avatar", "gamesPlayed", "memberSince", "name"]);
    expect(card).toMatchObject({ name: "Ada", avatar: "gorilla", memberSince: "2026-02-03T10:00:00Z", gamesPlayed: 3 });
    expect(card.achievements).toHaveLength(3);
    expect(Object.keys(card.achievements[0]).sort()).toEqual(["earnedAt", "id", "title"]);
    // Both streaks were reached at the third game; the tie goes by id.
    expect(card.achievements.map((a) => a.id)).toEqual(["dayStreak3", "winStreak3", "firstGame"]);
  });
  it("shows an approved upload and treats an unnamed profile as removed", () => {
    const data = buildAchievements([], ME, dressed, NOW);
    const up = buildPlayerCard(
      { ...profile, avatar_upload_status: "approved", avatar_upload_token: "22222222-2222-2222-2222-222222222222" },
      data,
    )!;
    expect(up.avatar).toBe(`upload:${profile.id}/22222222-2222-2222-2222-222222222222`);
    expect(buildPlayerCard({ ...profile, display_name: "  " }, data)).toBeNull();
  });
});

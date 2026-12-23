import { describe, expect, it } from "vitest";
import {
  LIST_DEFAULT,
  LIST_MAX,
  MAX_FOLLOWING,
  followCapReached,
  headToHead,
  isUuid,
  levelFromPoints,
  mayFollow,
  mayViewProfile,
  nextCursor,
  parseBefore,
  parseLimit,
  parseTab,
  pickSuggestions,
  playedWith,
  shapeFriendRows,
  winRate,
  withProfiles,
  type FriendProfile,
} from "../rules";

const ME = "00000000-0000-4000-8000-000000000001";
const THEM = "00000000-0000-4000-8000-000000000002";

describe("query parsing", () => {
  it("validates uuids", () => {
    expect(isUuid(ME)).toBe(true);
    expect(isUuid("nope")).toBe(false);
    expect(isUuid(undefined)).toBe(false);
    expect(isUuid(`${ME}x`)).toBe(false);
  });
  it("parses the tab", () => {
    expect(parseTab("following")).toBe("following");
    expect(parseTab("followers")).toBe("followers");
    expect(parseTab("blocked")).toBeNull();
    expect(parseTab(null)).toBeNull();
  });
  it("clamps the limit", () => {
    expect(parseLimit(null)).toBe(LIST_DEFAULT);
    expect(parseLimit("abc")).toBe(LIST_DEFAULT);
    expect(parseLimit("-5")).toBe(LIST_DEFAULT);
    expect(parseLimit("0")).toBe(LIST_DEFAULT);
    expect(parseLimit("1")).toBe(1);
    expect(parseLimit("100")).toBe(100);
    expect(parseLimit("101")).toBe(LIST_MAX);
    expect(parseLimit("999999")).toBe(LIST_DEFAULT);
  });
  it("normalises or drops the cursor", () => {
    expect(parseBefore("2026-11-19T10:00:00Z")).toBe("2026-11-19T10:00:00.000Z");
    expect(parseBefore("garbage")).toBeNull();
    expect(parseBefore("")).toBeNull();
    expect(parseBefore(null)).toBeNull();
  });
});

describe("permissions", () => {
  it("played with is a shared finished game or a shared room", () => {
    expect(playedWith(false, false)).toBe(false);
    expect(playedWith(true, false)).toBe(true);
    expect(playedWith(false, true)).toBe(true);
  });
  it("follow needs played with and never yourself", () => {
    expect(mayFollow(ME, THEM, true)).toBe(true);
    expect(mayFollow(ME, THEM, false)).toBe(false);
    expect(mayFollow(ME, ME, true)).toBe(false);
  });
  it("view matrix: self, either follow direction or played with", () => {
    const none = { iFollow: false, followsMe: false, played: false };
    expect(mayViewProfile(ME, ME, none)).toBe(true);
    expect(mayViewProfile(ME, THEM, none)).toBe(false);
    expect(mayViewProfile(ME, THEM, { ...none, iFollow: true })).toBe(true);
    expect(mayViewProfile(ME, THEM, { ...none, followsMe: true })).toBe(true);
    expect(mayViewProfile(ME, THEM, { ...none, played: true })).toBe(true);
  });
  it("cap is 500 following", () => {
    expect(MAX_FOLLOWING).toBe(500);
    expect(followCapReached(499)).toBe(false);
    expect(followCapReached(500)).toBe(true);
    expect(followCapReached(501)).toBe(true);
  });
});

const profiles = (list: FriendProfile[]) => new Map(list.map((p) => [p.id, p]));

describe("shapeFriendRows", () => {
  const edges = [
    { otherId: "a", createdAt: "2026-11-03T00:00:00Z" },
    { otherId: "gone", createdAt: "2026-11-02T00:00:00Z" },
    { otherId: "blank", createdAt: "2026-11-01T00:00:00Z" },
  ];
  it("keeps order, flags and levels, and drops removed or unnamed players", () => {
    const rows = shapeFriendRows(
      edges,
      profiles([
        { id: "a", name: " Ada ", avatar: "frog" },
        { id: "blank", name: "  ", avatar: null },
      ]),
      new Map([["a", 4]]),
      new Set(["a"]),
      new Set(["a", "blank"]),
    );
    expect(rows).toEqual([
      { id: "a", name: "Ada", avatar: "frog", level: 4, iFollow: true, followsMe: true, since: "2026-11-03T00:00:00Z" },
    ]);
  });
  it("leaves the level null when unknown", () => {
    const rows = shapeFriendRows([edges[0]], profiles([{ id: "a", name: "Ada", avatar: null }]), new Map(), new Set(), new Set());
    expect(rows[0].level).toBeNull();
    expect(rows[0].iFollow).toBe(false);
  });
});

describe("nextCursor", () => {
  it("is the last time of a full page, else null", () => {
    const e = [
      { otherId: "a", createdAt: "t3" },
      { otherId: "b", createdAt: "t2" },
    ];
    expect(nextCursor(e, 2)).toBe("t2");
    expect(nextCursor(e, 3)).toBeNull();
    expect(nextCursor([], 2)).toBeNull();
  });
});

describe("levelFromPoints", () => {
  it("is level 1 with no games and grows with points", () => {
    expect(levelFromPoints([])).toBe(1);
    expect(levelFromPoints(Array(60).fill(4))).toBeGreaterThan(levelFromPoints([4]));
  });
});

describe("pickSuggestions", () => {
  const rows = [
    { profileId: "a", finishedAt: "2026-11-01T10:00:00Z" },
    { profileId: "b", finishedAt: "2026-11-05T10:00:00Z" },
    { profileId: "a", finishedAt: "2026-11-09T10:00:00Z" },
    { profileId: ME, finishedAt: "2026-11-10T10:00:00Z" },
    { profileId: null, finishedAt: "2026-11-11T10:00:00Z" },
    { profileId: "followed", finishedAt: "2026-11-12T10:00:00Z" },
    { profileId: "c", finishedAt: "2026-11-05T10:00:00Z" },
  ];
  it("newest first, one per player, no self, no followed, no removed", () => {
    expect(pickSuggestions(rows, ME, new Set(["followed"]))).toEqual([
      { id: "a", lastPlayedAt: "2026-11-09T10:00:00Z" },
      { id: "b", lastPlayedAt: "2026-11-05T10:00:00Z" },
      { id: "c", lastPlayedAt: "2026-11-05T10:00:00Z" },
    ]);
  });
  it("caps at the limit (12 by default)", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ profileId: `p${i}`, finishedAt: new Date(2026, 10, 1, i).toISOString() }));
    expect(pickSuggestions(many, ME, new Set())).toHaveLength(12);
    expect(pickSuggestions(many, ME, new Set(), 3).map((p) => p.id)).toEqual(["p29", "p28", "p27"]);
    expect(pickSuggestions(many, ME, new Set(), 0)).toEqual([]);
  });
  it("withProfiles drops candidates without a usable profile", () => {
    const out = withProfiles(
      [
        { id: "a", lastPlayedAt: "x" },
        { id: "b", lastPlayedAt: "y" },
        { id: "c", lastPlayedAt: "z" },
      ],
      profiles([
        { id: "a", name: "Ada", avatar: "frog" },
        { id: "c", name: " ", avatar: null },
      ]),
    );
    expect(out).toEqual([{ id: "a", name: "Ada", avatar: "frog", lastPlayedAt: "x" }]);
  });
});

describe("winRate", () => {
  it("rounds to a whole percent and is null without games", () => {
    expect(winRate(0, 0)).toBeNull();
    expect(winRate(1, 3)).toBe(33);
    expect(winRate(2, 3)).toBe(67);
    expect(winRate(5, 5)).toBe(100);
  });
});

describe("headToHead", () => {
  it("is null with no shared game", () => {
    expect(headToHead([{ gameId: "g1", position: 1 }], [{ gameId: "g2", position: 1 }])).toBeNull();
    expect(headToHead([], [])).toBeNull();
  });
  it("counts only shared games, wins and who finished ahead", () => {
    const mine = [
      { gameId: "g1", position: 1 },
      { gameId: "g2", position: 3 },
      { gameId: "g3", position: 2 },
      { gameId: "solo", position: 1 },
    ];
    const theirs = [
      { gameId: "g1", position: 2 },
      { gameId: "g2", position: 1 },
      { gameId: "g3", position: 4 },
      { gameId: "other", position: 1 },
    ];
    expect(headToHead(mine, theirs)).toEqual({ games: 3, yourWins: 1, theirWins: 1, aheadYou: 2, aheadThem: 1, leader: "you" });
  });
  it("names them as leader, and calls an equal split even", () => {
    const a = [
      { gameId: "g1", position: 3 },
      { gameId: "g2", position: 3 },
    ];
    const b = [
      { gameId: "g1", position: 1 },
      { gameId: "g2", position: 2 },
    ];
    expect(headToHead(a, b)?.leader).toBe("them");
    const c = [
      { gameId: "g1", position: 1 },
      { gameId: "g2", position: 2 },
    ];
    const d = [
      { gameId: "g1", position: 2 },
      { gameId: "g2", position: 1 },
    ];
    expect(headToHead(c, d)?.leader).toBe("even");
  });
});

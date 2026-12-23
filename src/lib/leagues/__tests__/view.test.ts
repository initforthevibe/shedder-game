import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PERIODS,
  buildLeaderboardRows,
  ordinal,
  periodCountsLine,
  TIE_BREAK_LINE,
  leagueErrorMessage,
  normaliseInviteCode,
  periodLabel,
  periodTabLabel,
  rulesetChips,
} from "../view";

describe("periodLabel", () => {
  // Honolulu is UTC-10: local time on these instants is the day before, in the previous month and year.
  const oldTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "Pacific/Honolulu";
  });
  afterAll(() => {
    if (oldTz === undefined) delete process.env.TZ;
    else process.env.TZ = oldTz;
  });

  it("names a year by its UTC number, whatever the local zone", () => {
    expect(new Date("2026-01-01T00:00:00.000Z").getFullYear()).toBe(2025);
    expect(periodLabel("year", "2026-01-01T00:00:00.000Z")).toBe("2026");
  });
  it("names a month in UTC, whatever the local zone", () => {
    expect(new Date("2026-11-01T00:00:00.000Z").getMonth()).toBe(9);
    expect(periodLabel("month", "2026-11-01T00:00:00.000Z")).toBe("November 2026");
  });
  it("returns an empty label for a bad date", () => {
    expect(periodLabel("month", "nope")).toBe("");
  });
});

describe("periods", () => {
  it("offers month and year, in that order", () => {
    expect(PERIODS).toEqual(["month", "year"]);
    expect(periodTabLabel("month")).toBe("This month");
    expect(periodTabLabel("year")).toBe("This year");
  });
});

describe("rulesetChips", () => {
  it("shows the preset and the timer, never a deck count", () => {
    const chips = rulesetChips({ preset: "basic", deckCount: 2, turnSeconds: 60 });
    expect(chips).toEqual(["Standard rules", "60 s timer"]);
    expect(chips.join(" ")).not.toMatch(/deck/i);
  });
  it("labels the expansion and a missing timer", () => {
    expect(rulesetChips({ preset: "sa", deckCount: 1, turnSeconds: 0 })).toEqual([
      "Advanced rules",
      "No timer",
    ]);
  });
  it("adds the table level when the summary has one", () => {
    expect(rulesetChips({ preset: "basic", deckCount: 1, turnSeconds: 60, level: "expert" })).toEqual([
      "Standard rules",
      "60 s timer",
      "Expert table",
    ]);
    expect(rulesetChips({ preset: "basic", deckCount: 1, turnSeconds: 60, level: "beginner" })[2]).toBe(
      "Beginner table",
    );
  });
});

describe("buildLeaderboardRows", () => {
  const row = (
    id: string,
    points: number,
    name: string | null = id,
    rank = 1,
    tied = false,
  ) => ({
    profileId: id,
    rank,
    tied,
    displayName: name,
    avatar: "gorilla",
    points,
    games: 3,
    wins: 1,
    shitheadCount: 0,
  });

  it("uses the server's rank and marks first place", () => {
    const out = buildLeaderboardRows(
      [row("a", 9, "a", 1), row("b", 5, "b", 2), row("c", 1, "c", 3)],
      "b",
    );
    expect(out.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(out.map((r) => r.isFirst)).toEqual([true, false, false]);
    expect(out.map((r) => r.rankSpoken)).toEqual(["Rank 1", "Rank 2", "Rank 3"]);
  });
  it("does not recompute positions: a shared rank stays shared, and all rank-1 rows are first", () => {
    const out = buildLeaderboardRows(
      [
        row("a", 9, "a", 1, true),
        row("b", 9, "b", 1, true),
        row("c", 5, "c", 3, true),
        row("d", 5, "d", 3, true),
        row("e", 1, "e", 5),
      ],
      "x",
    );
    expect(out.map((r) => r.rank)).toEqual([1, 1, 3, 3, 5]);
    expect(out.map((r) => r.isFirst)).toEqual([true, true, false, false, false]);
    expect(out.map((r) => r.rankSpoken)).toEqual([
      "Tied for 1st",
      "Tied for 1st",
      "Tied for 3rd",
      "Tied for 3rd",
      "Rank 5",
    ]);
  });
  it("falls back to position and not tied when an old response has no rank", () => {
    const old = [row("a", 9), row("b", 5), row("c", 1)].map((r) => {
      const { rank: _rank, tied: _tied, ...rest } = r;
      void _rank;
      void _tied;
      return rest;
    });
    const out = buildLeaderboardRows(old, "x");
    expect(out.map((r) => r.rank)).toEqual([1, 2, 3]);
    expect(out.map((r) => r.tied)).toEqual([false, false, false]);
    expect(out.map((r) => r.isFirst)).toEqual([true, false, false]);
    expect(out.map((r) => r.rankSpoken)).toEqual(["Rank 1", "Rank 2", "Rank 3"]);
  });
  it("marks only the current player's row", () => {
    const out = buildLeaderboardRows([row("a", 9), row("b", 5)], "b");
    expect(out.map((r) => r.isMe)).toEqual([false, true]);
  });
  it("falls back to Removed player and carries stats through", () => {
    const [r] = buildLeaderboardRows([{ ...row("a", 4, null), shitheadCount: 2 }], "x");
    expect(r.name).toBe("Removed player");
    expect(r.shitheadCount).toBe(2);
    expect(r.games).toBe(3);
  });
  it("returns nothing for no rows", () => {
    expect(buildLeaderboardRows([], "x")).toEqual([]);
  });
});

describe("leagueErrorMessage", () => {
  it("never echoes server text", () => {
    const msg = leagueErrorMessage("join", 500);
    expect(msg).not.toMatch(/failed to|unauthorized|forbidden/i);
  });
  it("asks for a fresh sign-in on 401", () => {
    expect(leagueErrorMessage("create", 401)).toMatch(/sign in/i);
  });
  it("explains a rate limit", () => {
    expect(leagueErrorMessage("create", 429)).toMatch(/minute/i);
  });
  it("explains an unknown code and an invite-only league", () => {
    expect(leagueErrorMessage("joinCode", 404)).toMatch(/code/i);
    expect(leagueErrorMessage("join", 403)).toMatch(/invite/i);
  });
  it("has a fallback for every action", () => {
    for (const a of ["load", "join", "joinCode", "create", "start", "leaderboard"] as const) {
      expect(leagueErrorMessage(a, 500).length).toBeGreaterThan(10);
    }
  });
  it("has a message for a network failure", () => {
    expect(leagueErrorMessage("start", "network")).toMatch(/reach/i);
  });
});

describe("leagueErrorMessage, status cases", () => {
  it("start: 403 and 404", () => {
    expect(leagueErrorMessage("start", 403)).toMatch(/members/i);
    expect(leagueErrorMessage("start", 404)).toMatch(/could not be found/i);
  });
  it("create: 422 asks for a valid name", () => {
    expect(leagueErrorMessage("create", 422)).toMatch(/name/i);
  });
  it("joinCode: 422 and 404 say no league uses the code", () => {
    expect(leagueErrorMessage("joinCode", 422)).toMatch(/no league uses that code/i);
    expect(leagueErrorMessage("joinCode", 404)).toMatch(/no league uses that code/i);
  });
  it("leaderboard: 404", () => {
    expect(leagueErrorMessage("leaderboard", 404)).toMatch(/could not be found/i);
  });
  it("a server failure is not the connection message", () => {
    expect(leagueErrorMessage("join", 504)).not.toMatch(/reach the server/i);
  });
});

describe("normaliseInviteCode", () => {
  it("lowercases", () => {
    expect(normaliseInviteCode("A1B2C3D4E5F6")).toBe("a1b2c3d4e5f6");
  });
  it("strips spaces and dashes from a pasted code", () => {
    expect(normaliseInviteCode("  A1B2-C3D4 E5F6 ")).toBe("a1b2c3d4e5f6");
  });
  it("caps at 12 characters", () => {
    expect(normaliseInviteCode("a1b2c3d4e5f6aaaa")).toBe("a1b2c3d4e5f6");
  });
  it("drops anything that is not 0-9 or a-f", () => {
    expect(normaliseInviteCode("xyz!g-h0129abcdef")).toBe("0129abcdef");
  });
  it("returns an empty string for nothing usable", () => {
    expect(normaliseInviteCode("   ")).toBe("");
    expect(normaliseInviteCode("ghijk")).toBe("");
  });
});

describe("ordinal", () => {
  it("handles 1st, 2nd, 3rd and the teens", () => {
    expect([1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual([
      "1st",
      "2nd",
      "3rd",
      "4th",
      "10th",
      "11th",
      "12th",
      "13th",
      "21st",
      "22nd",
      "23rd",
      "101st",
      "111th",
    ]);
  });
});

describe("leaderboard explanation", () => {
  it("states the tie-break ladder in order", () => {
    expect(TIE_BREAK_LINE).toBe(
      "Level on points? Fewer shithead finishes wins, then more wins, then fewer games. Still level means a shared rank.",
    );
  });
  it("says counts reset monthly in the month view and cover the year in the year view", () => {
    expect(periodCountsLine("month")).toBe("Counts reset each month.");
    expect(periodCountsLine("year")).toBe("Counts cover the whole year.");
  });
});

import { describe, expect, it, vi } from "vitest";
import { allWithinLimits, joinByCodeLimits, leagueJoinLimits } from "../joinLimits";

describe("joinByCodeLimits", () => {
  it("limits per player (10 per 10 minutes) and per address (60 per 10 minutes)", () => {
    expect(joinByCodeLimits("u1", "1.2.3.4")).toEqual([
      { key: "room-join:u1", limit: 10, windowSeconds: 600 },
      { key: "room-join-ip:1.2.3.4", limit: 60, windowSeconds: 600 },
    ]);
  });

  it("skips the address limit when the address is unknown", () => {
    expect(joinByCodeLimits("u1", null)).toEqual([{ key: "room-join:u1", limit: 10, windowSeconds: 600 }]);
  });

  it("keys two players apart", () => {
    expect(joinByCodeLimits("a", null)[0].key).not.toBe(joinByCodeLimits("b", null)[0].key);
  });
});

describe("allWithinLimits", () => {
  const limits = joinByCodeLimits("u1", "1.2.3.4");

  it("is true when every check passes", async () => {
    const check = vi.fn(async () => true);
    expect(await allWithinLimits(limits, check)).toBe(true);
    expect(check).toHaveBeenCalledWith("room-join:u1", 10, 600);
    expect(check).toHaveBeenCalledTimes(2);
  });

  it("stops at the first exhausted limit", async () => {
    const check = vi.fn(async () => false);
    expect(await allWithinLimits(limits, check)).toBe(false);
    expect(check).toHaveBeenCalledTimes(1);
  });
});

describe("leagueJoinLimits", () => {
  it("limits per player and per address, like room codes", () => {
    expect(leagueJoinLimits("code", "u1", "1.2.3.4")).toEqual([
      { key: "league-join-code:u1", limit: 10, windowSeconds: 600 },
      { key: "league-join-code-ip:1.2.3.4", limit: 60, windowSeconds: 600 },
    ]);
  });

  it("skips the address limit when the address is unknown", () => {
    expect(leagueJoinLimits("id", "u1", null)).toEqual([{ key: "league-join-id:u1", limit: 10, windowSeconds: 600 }]);
  });

  it("keeps the code and id routes and the room limiter in separate buckets", () => {
    const keys = [
      leagueJoinLimits("code", "u1", null)[0].key,
      leagueJoinLimits("id", "u1", null)[0].key,
      joinByCodeLimits("u1", null)[0].key,
    ];
    expect(new Set(keys).size).toBe(3);
  });
});

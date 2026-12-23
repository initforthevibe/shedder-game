import type { JourneyProgress } from "../progress";
import { describe, expect, test } from "vitest";
import { jokerCount, type GameEvent } from "@/engine";
import { LEVELS, levelById } from "../levels";
import {
  ZERO_POWER_UPS,
  addCounts,
  capSpent,
  capToInventory,
  earnedPowerUps,
  grantFor,
  journeyGrant,
  inventoryUsed,
  inventoryOf,
  mergeSpent,
  parseSpent,
  powerUpsLine,
  powerUpsToReveal,
  parseSpentBody,
  remainingFor,
  gameUsed,
  seriesBrought,
  totalUsed,
  powerUpsAllowed,
  startJokerOffered,
  usedIn,
  type PowerUpCounts,
} from "../powerUps";

const counts = (blockers: number, draws: number, startJokers: number): PowerUpCounts => ({
  blockers,
  draws,
  startJokers,
});

describe("earnedPowerUps", () => {
  test("nothing passed earns nothing", () => {
    expect(earnedPowerUps({})).toEqual(ZERO_POWER_UPS);
  });

  test("passing level 3 earns 2 extra draws", () => {
    expect(earnedPowerUps({ 3: 1 })).toEqual(counts(0, 2, 0));
  });

  test("passing levels 3 and 4 earns a blocker, two draws and a starting joker", () => {
    expect(earnedPowerUps({ 3: 1, 4: 1 })).toEqual({ blockers: 1, draws: 2, startJokers: 1 });
  });

  test("a level with 0 stars does not count as passed", () => {
    expect(earnedPowerUps({ 3: 0, 4: 0 })).toEqual(ZERO_POWER_UPS);
  });

  test("a higher star on a passed level earns nothing more", () => {
    expect(earnedPowerUps({ 3: 3, 4: 2 })).toEqual({ blockers: 1, draws: 2, startJokers: 1 });
  });
});

describe("inventoryOf", () => {
  test("earned minus spent, per kind", () => {
    expect(inventoryOf(counts(1, 2, 1), counts(1, 0, 0))).toEqual(counts(0, 2, 1));
  });

  test("floors at 0 when spent is more than earned", () => {
    expect(inventoryOf(counts(0, 1, 0), counts(2, 3, 1))).toEqual(counts(0, 0, 0));
  });
});

describe("mergeSpent and capSpent", () => {
  test("mergeSpent takes the larger count per kind", () => {
    expect(mergeSpent(counts(1, 0, 2), counts(0, 2, 1))).toEqual(counts(1, 2, 2));
  });

  test("capSpent takes the smaller count per kind", () => {
    expect(capSpent(counts(3, 2, 1), counts(1, 2, 0))).toEqual(counts(1, 2, 0));
  });
});

describe("parseSpent", () => {
  test("accepts a well-formed object", () => {
    expect(parseSpent({ blockers: 1, draws: 2, startJokers: 0 })).toEqual(counts(1, 2, 0));
  });

  test("a missing key counts as 0", () => {
    expect(parseSpent({ draws: 2 })).toEqual(counts(0, 2, 0));
  });

  test("rejects negatives, floats, strings and NaN (all zeros)", () => {
    expect(parseSpent({ blockers: -1, draws: 2, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
    expect(parseSpent({ blockers: 1.5, draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
    expect(parseSpent({ blockers: "1", draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
    expect(parseSpent({ blockers: NaN, draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
  });

  test("anything that is not a plain object is all zeros", () => {
    expect(parseSpent(null)).toEqual(ZERO_POWER_UPS);
    expect(parseSpent(undefined)).toEqual(ZERO_POWER_UPS);
    expect(parseSpent(3)).toEqual(ZERO_POWER_UPS);
    expect(parseSpent("draws")).toEqual(ZERO_POWER_UPS);
    expect(parseSpent([1, 2, 3])).toEqual(ZERO_POWER_UPS);
  });
});

describe("usedIn", () => {
  const events: GameEvent[] = [
    { type: "JOKER_BLOCKED", seat: 0 },
    { type: "EXTRA_DRAWN", seat: 0 },
    { type: "EXTRA_DRAWN", seat: 0 },
    { type: "JOKER_BLOCKED", seat: 1 },
    { type: "EXTRA_DRAWN", seat: 2 },
  ];

  test("counts only the given seat", () => {
    expect(usedIn(events, 0)).toEqual(counts(1, 2, 0));
    expect(usedIn(events, 1)).toEqual(counts(1, 0, 0));
    expect(usedIn(events, 2)).toEqual(counts(0, 1, 0));
  });

  test("no events, no use", () => {
    expect(usedIn([], 0)).toEqual(ZERO_POWER_UPS);
  });
});

describe("addCounts", () => {
  test("adds per kind", () => {
    expect(addCounts(counts(1, 0, 2), counts(0, 2, 1))).toEqual(counts(1, 2, 3));
  });
});

describe("powerUpsAllowed", () => {
  test("refused only at level 5 star 3", () => {
    expect(powerUpsAllowed(5, 3)).toBe(false);
    expect(powerUpsAllowed(5, 2)).toBe(true);
    expect(powerUpsAllowed(5, 1)).toBe(true);
    expect(powerUpsAllowed(4, 3)).toBe(true);
    expect(powerUpsAllowed(6, 3)).toBe(true);
  });
});

describe("startJokerOffered", () => {
  test("offered only where the deck has jokers", () => {
    expect(startJokerOffered(levelById(1)!, 1)).toBe(false);
    expect(startJokerOffered(levelById(5)!, 2)).toBe(true);
    // Every level's answer agrees with its deck, whatever the deck is.
    for (const level of LEVELS) {
      expect(startJokerOffered(level, 2)).toBe(jokerCount(level.base) > 0);
    }
  });
});

describe("grantFor", () => {
  test("maps the brought counts to a grant, starting joker when any is brought", () => {
    expect(grantFor(counts(1, 2, 1))).toEqual({ blockers: 1, draws: 2, startJoker: true });
    expect(grantFor(counts(0, 0, 0))).toEqual({ blockers: 0, draws: 0, startJoker: false });
  });
});

describe("parseSpent hardening", () => {
  test("Infinity, 1e300 and unsafe integers are not counts", () => {
    expect(parseSpent({ blockers: Infinity, draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
    expect(parseSpent({ blockers: 1e300, draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
    expect(parseSpent({ blockers: Number.MAX_SAFE_INTEGER + 2, draws: 0, startJokers: 0 })).toEqual(ZERO_POWER_UPS);
  });

  test("a __proto__ key from JSON.parse is ignored and pollutes nothing", () => {
    const raw = JSON.parse('{"__proto__":{"blockers":9},"blockers":1,"draws":2,"startJokers":0}');
    expect(parseSpent(raw)).toEqual(counts(1, 2, 0));
    expect(({} as Record<string, unknown>).blockers).toBeUndefined();
  });
});

describe("parseSpentBody (the power-ups route's body check)", () => {
  const ok = { spent: { blockers: 1, draws: 2, startJokers: 0 } };

  test("accepts exactly { spent: PowerUpCounts }", () => {
    expect(parseSpentBody(ok)).toEqual(counts(1, 2, 0));
    expect(parseSpentBody({ spent: { blockers: 0, draws: 0, startJokers: 0 } })).toEqual(ZERO_POWER_UPS);
  });

  test("zeros are valid, a bad value is not (parseSpent would hide it as zeros)", () => {
    expect(parseSpentBody({ spent: { blockers: -1, draws: 0, startJokers: 0 } })).toBeNull();
    expect(parseSpentBody({ spent: { blockers: 1.5, draws: 0, startJokers: 0 } })).toBeNull();
    expect(parseSpentBody({ spent: { blockers: "1", draws: 0, startJokers: 0 } })).toBeNull();
    expect(parseSpentBody({ spent: { blockers: Infinity, draws: 0, startJokers: 0 } })).toBeNull();
    expect(parseSpentBody({ spent: { blockers: 1e300, draws: 0, startJokers: 0 } })).toBeNull();
    expect(parseSpentBody({ spent: { blockers: null, draws: 0, startJokers: 0 } })).toBeNull();
  });

  test("a missing spent, a missing kind, an extra key anywhere or a wrong shape is refused", () => {
    expect(parseSpentBody({})).toBeNull();
    expect(parseSpentBody({ spent: { blockers: 1, draws: 2 } })).toBeNull();
    expect(parseSpentBody({ ...ok, extra: 1 })).toBeNull();
    expect(parseSpentBody({ spent: { ...ok.spent, extra: 1 } })).toBeNull();
    expect(parseSpentBody(JSON.parse('{"spent":{"blockers":0,"draws":0,"startJokers":0},"__proto__":{"x":1}}'))).toBeNull();
    expect(parseSpentBody(JSON.parse('{"spent":{"blockers":0,"draws":0,"startJokers":0,"__proto__":1}}'))).toBeNull();
    for (const bad of [null, undefined, "x", 1, [], [ok], { spent: null }, { spent: [] }, { spent: "x" }]) {
      expect(parseSpentBody(bad)).toBeNull();
    }
  });
});

describe("series pool (DEV-1165, best of 3 shares one pool)", () => {
  test("remainingFor: brought minus used per kind, floor 0", () => {
    expect(remainingFor(counts(1, 2, 1), counts(1, 1, 1))).toEqual(counts(0, 1, 0));
    expect(remainingFor(counts(0, 1, 0), counts(0, 3, 0))).toEqual(counts(0, 0, 0));
  });

  test("gameUsed: events of the whole game plus a dealt Starting Joker", () => {
    const events = [
      { type: "JOKER_BLOCKED", seat: 0 },
      { type: "EXTRA_DRAWN", seat: 0 },
      { type: "EXTRA_DRAWN", seat: 1 },
    ] as unknown as GameEvent[];
    expect(gameUsed(events, true)).toEqual(counts(1, 1, 1));
    expect(gameUsed(events, false)).toEqual(counts(1, 1, 0));
    expect(gameUsed([], false)).toEqual(ZERO_POWER_UPS);
  });

  test("seriesBrought: game 1 brings the lot, later games the remainder and never a Starting Joker", () => {
    const brought = counts(1, 2, 1);
    expect(seriesBrought(brought, ZERO_POWER_UPS, 0)).toEqual(brought);
    expect(seriesBrought(brought, counts(0, 1, 1), 1)).toEqual(counts(1, 1, 0));
    expect(seriesBrought(brought, counts(0, 0, 0), 1)).toEqual(counts(1, 2, 0));
  });

  test("totalUsed sums every kind", () => {
    expect(totalUsed(counts(1, 2, 1))).toBe(4);
    expect(totalUsed(ZERO_POWER_UPS)).toBe(0);
  });
});

describe("powerUpsToReveal and powerUpsLine (DEV-1165)", () => {
  const chain = (n: number): JourneyProgress => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 1])) as JourneyProgress;
  test("earned(after) minus earned(before), floor 0", () => {
    expect(powerUpsToReveal(chain(3), chain(4))).toEqual({ blockers: 1, draws: 0, startJokers: 1 });
    expect(powerUpsToReveal(chain(2), chain(3))).toEqual({ blockers: 0, draws: 2, startJokers: 0 });
    expect(powerUpsToReveal(chain(4), chain(4))).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
    expect(powerUpsToReveal(chain(4), chain(2))).toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });
  test("the result line has correct singular and plural names", () => {
    expect(powerUpsLine({ blockers: 1, draws: 0, startJokers: 1 })).toBe("New: 1 Joker Blocker, 1 Starting Joker");
    expect(powerUpsLine({ blockers: 0, draws: 2, startJokers: 0 })).toBe("New: 2 Extra Draws");
    expect(powerUpsLine({ blockers: 2, draws: 1, startJokers: 3 })).toBe("New: 2 Joker Blockers, 1 Extra Draw, 3 Starting Jokers");
    expect(powerUpsLine({ blockers: 0, draws: 0, startJokers: 0 })).toBeNull();
  });
});

describe("capToInventory (Retry keeps the loadout, R13)", () => {
  test("keeps what is still owned, per kind", () => {
    expect(capToInventory({ blockers: 1, draws: 2, startJokers: 1 }, { blockers: 1, draws: 2, startJokers: 1 })).toEqual({ blockers: 1, draws: 2, startJokers: 1 });
  });

  test("cuts each kind to what the inventory has left after the spend", () => {
    expect(capToInventory({ blockers: 1, draws: 2, startJokers: 1 }, { blockers: 0, draws: 1, startJokers: 1 })).toEqual({ blockers: 0, draws: 1, startJokers: 1 });
  });

  test("never raises a count", () => {
    expect(capToInventory({ blockers: 0, draws: 0, startJokers: 0 }, { blockers: 3, draws: 3, startJokers: 3 })).toEqual(ZERO_POWER_UPS);
  });
});

describe("first-star boss boost", () => {
  test("is automatic only on one-star bosses", () => {
    for (const level of LEVELS) {
      for (const star of [1, 2, 3] as const) {
        const free = !!level.boss && star === 1;
        expect(journeyGrant(level, star, ZERO_POWER_UPS)).toEqual({
          blockers: free ? 1 : 0, draws: 0, startJoker: free,
        });
        expect(startJokerOffered(level, star)).toBe(!free && jokerCount(level.base) > 0);
      }
    }
  });

  test("uses the free blocker before the player's own and never charges for the free Joker", () => {
    const brought = counts(1, 2, 0);
    const grant = journeyGrant(levelById(5)!, 1, brought);
    expect(grant).toEqual({ blockers: 2, draws: 2, startJoker: true });
    expect(inventoryUsed(brought, grant, true)).toEqual(ZERO_POWER_UPS);
    expect(inventoryUsed(brought, { blockers: 1, draws: 1 }, true)).toEqual(counts(0, 1, 0));
    expect(inventoryUsed(brought, { blockers: 0, draws: 1 }, true)).toEqual(counts(1, 1, 0));
    expect(inventoryUsed(counts(0, 0, 1), null, true)).toEqual(counts(0, 0, 1));
  });
});

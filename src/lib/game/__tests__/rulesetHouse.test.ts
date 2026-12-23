import { describe, expect, it } from "vitest";
import {
  HOUSE_PRISON_KEYS,
  applyHouse,
  houseFromForm,
  houseLine,
  houseShapeProblem,
  sameHouse,
  toStoredHouse,
  type RulesetHouse,
} from "../rulesetHouse";

const allOff = (level: "beginner" | "expert" = "beginner"): RulesetHouse => ({
  prison: Object.fromEntries(HOUSE_PRISON_KEYS.map((k) => [k, false])) as RulesetHouse["prison"],
  level,
});

describe("HOUSE_PRISON_KEYS", () => {
  it("is the digital house rules without the table level", () => {
    expect([...HOUSE_PRISON_KEYS]).toEqual(["slap", "reverseOnDoubles", "shaming", "losersTax", "tenOnLow", "tableLock"]);
    expect(HOUSE_PRISON_KEYS).not.toContain("noSafetyNet");
  });
});

describe("houseShapeProblem", () => {
  it("accepts a full valid house", () => {
    expect(houseShapeProblem(allOff("expert"))).toBeNull();
  });
  it("rejects bad shapes", () => {
    expect(houseShapeProblem(null)).not.toBeNull();
    expect(houseShapeProblem("x")).not.toBeNull();
    expect(houseShapeProblem([])).not.toBeNull();
    expect(houseShapeProblem({ ...allOff(), prison: { ...allOff().prison, bogus: true } })).not.toBeNull();
    expect(houseShapeProblem({ ...allOff(), prison: { ...allOff().prison, slap: "yes" } })).not.toBeNull();
    expect(houseShapeProblem({ ...allOff(), level: "pro" })).not.toBeNull();
  });
  it("rejects a missing key", () => {
    const { slap: _slap, ...rest } = allOff().prison;
    expect(houseShapeProblem({ prison: rest, level: "beginner" })).not.toBeNull();
  });
});

describe("toStoredHouse and sameHouse", () => {
  it("drops an extra key", () => {
    const dirty = { ...allOff(), prison: { ...allOff().prison, extra: true } } as unknown as RulesetHouse;
    expect(toStoredHouse(dirty)).toEqual(allOff());
  });
  it("undefined only equals undefined", () => {
    expect(sameHouse(undefined, undefined)).toBe(true);
    expect(sameHouse(undefined, allOff())).toBe(false);
    expect(sameHouse(allOff(), undefined)).toBe(false);
    expect(sameHouse(allOff(), allOff())).toBe(true);
    expect(sameHouse(allOff(), allOff("expert"))).toBe(false);
  });
});

describe("houseFromForm and applyHouse", () => {
  it("reads the level from noSafetyNet", () => {
    const h = houseFromForm({ slap: true, noSafetyNet: true });
    expect(h.level).toBe("expert");
    expect(h.prison.slap).toBe(true);
    expect(h.prison.shaming).toBe(false);
  });
  it("applyHouse sets house keys and level, keeps unrelated keys", () => {
    const h: RulesetHouse = { ...allOff("expert"), prison: { ...allOff().prison, slap: true } };
    const out = applyHouse({ timerish: true, shaming: true }, h);
    expect(out).toMatchObject({ slap: true, noSafetyNet: true, timerish: true, shaming: false });
  });
});

describe("houseLine", () => {
  it("lists stealing, the rules and the level", () => {
    const h: RulesetHouse = { ...allOff("expert"), prison: { ...allOff().prison, tableLock: true } };
    expect(houseLine(h, true)).toBe("Stealing · Table lock · Expert");
  });
  it("says so when there are none", () => {
    expect(houseLine(allOff(), false)).toBe("No house rules · Beginner");
  });
});

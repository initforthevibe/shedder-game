import { describe, it, expect } from "vitest";
import { lobbySummary } from "../lobbySummary";
import { buildRoomConfig } from "../config";

describe("lobbySummary", () => {
  it("falls back to a beginner Standard table with a 60 s timer when there is no ruleset", () => {
    expect(lobbySummary(null)).toEqual({
      level: "beginner",
      ruleset: "standard",
      rulesetLabel: "Standard rules",
      turnLabel: "60s turns",
      houseRules: [],
    });
  });

  it("reads a stored room config", () => {
    const s = lobbySummary(buildRoomConfig({ preset: "sa", turnSeconds: 30, prison: { slap: true, noSafetyNet: true } }));
    expect(s.level).toBe("expert");
    expect(s.ruleset).toBe("advanced");
    expect(s.turnLabel).toBe("30s turns");
    // The Advanced preset has four-of-a-kind steal and counter-eight on, so Stealing shows first.
    expect(s.houseRules).toEqual(["Stealing", "Slap the pile"]);
  });

  it("says No limit for a zero timer", () => {
    expect(lobbySummary(buildRoomConfig({ preset: "basic", turnSeconds: 0 })).turnLabel).toBe("No limit");
  });

  it("never lists the level as a house rule and uses the rule titles", () => {
    const s = lobbySummary(
      buildRoomConfig({
        preset: "basic",
        cards: { fourKindSteal: false, counterEight: false },
        prison: { noSafetyNet: true, reverseOnDoubles: true, losersTax: true, tableLock: true },
      }),
    );
    expect(s.houseRules).toEqual(["Reverse on doubles", "Stupid tax", "Table lock"]);
  });

  it("keeps an unknown flag under its own name", () => {
    expect(lobbySummary({ prison: { tableLock: false, somethingNew: true } }).houseRules).toEqual(["somethingNew"]);
  });

  it("a new table is loose and shows no Table lock chip", () => {
    // A new Standard table is sent with Stealing off (rulesetInput); the bare preset still has the steal on.
    expect(lobbySummary(buildRoomConfig({ preset: "basic", cards: { fourKindSteal: false, counterEight: false } })).houseRules).toEqual([]);
  });

  it("a table stored before Table lock follows the old switch: looseTableau false is locked, true is not", () => {
    expect(lobbySummary({ prison: { slap: true, looseTableau: false } }).houseRules).toEqual(["Slap the pile", "Table lock"]);
    expect(lobbySummary({ prison: { slap: true, looseTableau: true } }).houseRules).toEqual(["Slap the pile"]);
  });

  it("names the ruleset: Standard, Advanced, or Custom for anything else", () => {
    expect(lobbySummary(buildRoomConfig({ preset: "basic" })).ruleset).toBe("standard");
    expect(lobbySummary(buildRoomConfig({ preset: "sa" })).ruleset).toBe("advanced");
    expect(lobbySummary(buildRoomConfig({ preset: "basic", powers: { reset: "2", mirror: "3", under: "7", burn: "10" }, jokers: 0 })).ruleset).toBe("custom");
    expect(lobbySummary(buildRoomConfig({ preset: "basic", powers: { reset: "2", mirror: "5", under: "7", burn: "10" }, jokers: 4 })).ruleset).toBe("custom");
  });

  it("labels the ruleset chip with a saved ruleset's name, else Standard / Advanced / Custom rules", () => {
    expect(lobbySummary(buildRoomConfig({ preset: "sa" })).rulesetLabel).toBe("Advanced rules");
    const custom = buildRoomConfig({ preset: "basic", powers: { reset: "2", mirror: "3", burn: "10" }, jokers: 4 });
    expect(lobbySummary(custom).rulesetLabel).toBe("Custom rules");
    const named = buildRoomConfig({ preset: "basic", powers: { reset: "2", mirror: "3", burn: "10" }, jokers: 4, name: "Friday chaos" });
    expect(lobbySummary(named).rulesetLabel).toBe("Friday chaos");
    expect(lobbySummary(named).ruleset).toBe("custom");
  });

  it("lists Stealing first when either steal flag is on, and not when both are off (DEV-1003)", () => {
    expect(lobbySummary({ cards: { fourKindSteal: true, counterEight: false }, prison: { slap: true, tableLock: false } }).houseRules).toEqual(["Stealing", "Slap the pile"]);
    expect(lobbySummary({ cards: { fourKindSteal: false, counterEight: true } }).houseRules).toEqual(["Stealing"]);
    expect(lobbySummary({ cards: { fourKindSteal: false, counterEight: false }, prison: { slap: true, tableLock: false } }).houseRules).toEqual(["Slap the pile"]);
    expect(lobbySummary(buildRoomConfig({ preset: "basic", cards: { fourKindSteal: false, counterEight: false } })).houseRules).not.toContain("Stealing");
    expect(lobbySummary(buildRoomConfig({ preset: "basic", cards: { fourKindSteal: true, counterEight: false } })).houseRules).toEqual(["Stealing"]);
  });
});

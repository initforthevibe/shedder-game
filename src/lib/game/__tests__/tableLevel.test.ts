import { describe, it, expect } from "vitest";
import { tableLevel, withTableLevel, TABLE_LEVELS, TABLE_LEVEL_LABEL, HOUSE_RULE_KEYS_HIDDEN } from "../tableLevel";
import { buildRoomConfig } from "../config";

describe("tableLevel", () => {
  it("is beginner by default and for anything without the flag", () => {
    expect(tableLevel(undefined)).toBe("beginner");
    expect(tableLevel(null)).toBe("beginner");
    expect(tableLevel({})).toBe("beginner");
    expect(tableLevel({ prison: {} })).toBe("beginner");
    expect(tableLevel({ prison: { noSafetyNet: false } })).toBe("beginner");
    expect(tableLevel({ prison: { slap: true } })).toBe("beginner");
  });

  it("is expert only when noSafetyNet is exactly true", () => {
    expect(tableLevel({ prison: { noSafetyNet: true } })).toBe("expert");
    expect(tableLevel({ prison: { noSafetyNet: true, slap: false } })).toBe("expert");
  });

  it("reads a full engine config", () => {
    expect(tableLevel(buildRoomConfig({ preset: "basic" }))).toBe("beginner");
    expect(tableLevel(buildRoomConfig({ preset: "sa", prison: { noSafetyNet: true } }))).toBe("expert");
  });
});

describe("withTableLevel", () => {
  it("sets noSafetyNet for expert and clears it for beginner", () => {
    expect(withTableLevel({}, "expert")).toEqual({ noSafetyNet: true });
    expect(withTableLevel({ noSafetyNet: true }, "beginner")).toEqual({ noSafetyNet: false });
  });

  it("keeps every other house rule", () => {
    expect(withTableLevel({ slap: true, losersTax: false }, "expert")).toEqual({
      slap: true,
      losersTax: false,
      noSafetyNet: true,
    });
  });

  it("does not mutate its input", () => {
    const prison = { slap: true };
    withTableLevel(prison, "expert");
    expect(prison).toEqual({ slap: true });
  });

  it("round-trips through tableLevel", () => {
    for (const level of TABLE_LEVELS) {
      expect(tableLevel({ prison: withTableLevel({ slap: true }, level) })).toBe(level);
    }
  });

  it("reaches the engine config through buildRoomConfig", () => {
    const expert = buildRoomConfig({ preset: "basic", prison: withTableLevel({}, "expert") });
    expect(expert.prison.noSafetyNet).toBe(true);
    const beginner = buildRoomConfig({ preset: "basic", prison: withTableLevel({}, "beginner") });
    expect(beginner.prison.noSafetyNet).toBe(false);
  });
});

describe("labels", () => {
  it("has a label for each level", () => {
    expect(TABLE_LEVEL_LABEL.beginner).toBe("Beginner table");
    expect(TABLE_LEVEL_LABEL.expert).toBe("Expert table");
  });

  it("hides noSafetyNet from the house-rule list", () => {
    expect(HOUSE_RULE_KEYS_HIDDEN).toContain("noSafetyNet");
  });
});

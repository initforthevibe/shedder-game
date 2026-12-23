import { describe, expect, it } from "vitest";
import { LEVELS } from "@/lib/journey/levels";
import { TABLE_SKINS, bossSkinFor, contrastRatio, effectiveSkin, isTableSkinId, ownsSkin, unlockedTableSkins } from "../skins";

describe("table skins", () => {
  it("owns only the default felt with no progress", () => {
    expect([...unlockedTableSkins({})]).toEqual(["felt"]);
  });

  it("unlocks exactly the beaten boss's skin, at any star", () => {
    expect([...unlockedTableSkins({ 5: 1 })].sort()).toEqual(["disco", "felt"]);
    expect(ownsSkin({ 11: 3 }, "throne")).toBe(true);
    expect(ownsSkin({ 7: 3 }, "casino")).toBe(false);
    expect(ownsSkin({ 8: 0 }, "casino")).toBe(false);
  });

  it("ties every boss skin to a boss level whose themeId is the skin id", () => {
    const bosses = TABLE_SKINS.filter((s) => s.level !== null);
    expect(bosses).toHaveLength(6);
    for (const s of bosses) {
      const level = LEVELS.find((l) => l.id === s.level);
      expect(level?.themeId).toBe(s.id);
      expect(level?.boss).toBeTruthy();
    }
    expect(LEVELS.filter((l) => l.boss).map((l) => l.id).sort((a, b) => a - b)).toEqual(bosses.map((s) => s.level));
  });

  it("forces a boss level's skin over the player's pick", () => {
    expect(bossSkinFor(7)).toBeNull();
    expect(bossSkinFor(8)).toBe("casino");
    expect(effectiveSkin("casino", "throne")).toBe("casino");
    expect(effectiveSkin(null, "throne")).toBe("throne");
  });

  it("validates ids", () => {
    expect(isTableSkinId("mansion")).toBe(true);
    expect(isTableSkinId("bogus")).toBe(false);
    expect(isTableSkinId(3)).toBe(false);
  });

  it.each(TABLE_SKINS.map((s) => [s.id, s.felt] as const))("%s keeps the red backs and the gold ring readable", (_id, felt) => {
    expect(contrastRatio(felt, "#dc3428")).toBeGreaterThanOrEqual(1.5);
    expect(contrastRatio(felt, "#f9c22e")).toBeGreaterThanOrEqual(3);
  });
});

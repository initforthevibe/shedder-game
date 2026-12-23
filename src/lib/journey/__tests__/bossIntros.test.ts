import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LEVELS } from "../levels";
import { BOSS_INTROS, introFor, introMatchesLevel, introToPlay, parseSeenIntros } from "../bossIntros";

describe("boss intros", () => {
  it("has one intro per boss level, matching its boss", () => {
    expect(BOSS_INTROS.map((i) => i.level)).toEqual(LEVELS.filter((l) => l.boss).map((l) => l.id));
    for (const i of BOSS_INTROS) expect(introMatchesLevel(i)).toBe(true);
  });

  it("ships every still (and every clip it names)", () => {
    for (const i of BOSS_INTROS) {
      expect(existsSync(join(__dirname, "../../../../public", i.still))).toBe(true);
      if (i.clip) expect(existsSync(join(__dirname, "../../../../public", i.clip))).toBe(true);
    }
  });

  it("plays the first time per boss only, never on a road level", () => {
    expect(introToPlay(7, new Set())).toBeNull();
    expect(introToPlay(8, new Set())?.boss).toBe("Card Shark");
    expect(introToPlay(8, new Set([8]))).toBeNull();
    expect(introFor(11)?.line).toMatch(/peasant!$/);
  });

  it("reads the seen set defensively", () => {
    expect([...parseSeenIntros("[5,8,7,\"x\",11]")]).toEqual([5, 8, 11]);
    expect(parseSeenIntros("{oops").size).toBe(0);
    expect(parseSeenIntros(null).size).toBe(0);
  });
});

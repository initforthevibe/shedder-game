import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BADGE_FILES, badgeSrc } from "../badges";
import { buildAchievements, journeyAchievements, mostRecent, type AchievementId } from "../evaluate";
import type { JourneyProgress } from "@/lib/journey/progress";

const NOW = new Date("2026-11-19T12:00:00Z");
const ME = "me";
const build = (progress?: JourneyProgress, extra: { firstWonAt?: Record<number, string>; updatedAt?: Record<number, string> } = {}) =>
  buildAchievements([], ME, { avatarPicked: false, onboarded: false }, NOW, 0, null, progress ? { progress, ...extra } : undefined);
const earnedIds = (p: JourneyProgress) =>
  journeyAchievements({ progress: p }).filter((a) => a.earned).map((a) => a.id);
const all = (star: 1 | 2 | 3): JourneyProgress => Object.fromEntries(Array.from({ length: 11 }, (_, i) => [i + 1, star]));

describe("the six journey badges", () => {
  it("are left out without journey data (the ten stay ten) and present with it, even an empty map", () => {
    expect(build().achievements).toHaveLength(10);
    expect(build({}).achievements).toHaveLength(16);
    expect(build({}).achievements.slice(10).map((a) => a.id)).toEqual(["firstSteps", "halfway", "roadsEnd", "hardMode", "perfectionist", "goldStandard"]);
    expect(build({}).achievements.filter((a) => a.earned)).toHaveLength(0);
  });

  it("First steps, Halfway there and Road's end follow levels 1, 5 and 11 (any star)", () => {
    expect(earnedIds({})).toEqual([]);
    expect(earnedIds({ 1: 1 })).toEqual(["firstSteps"]);
    expect(earnedIds({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 })).toEqual(["firstSteps", "halfway"]);
    expect(earnedIds({ ...all(1), 11: 0 } as never)).toEqual(["firstSteps", "halfway"]);
    expect(earnedIds(all(1))).toEqual(["firstSteps", "halfway", "roadsEnd"]);
  });

  it("Hard mode is any level at star 2, Perfectionist any level at star 3, Gold standard requires 15 stars and six boss wins", () => {
    expect(earnedIds({ 1: 2 })).toEqual(["firstSteps", "hardMode"]);
    expect(earnedIds({ 1: 3 })).toEqual(["firstSteps", "hardMode", "perfectionist"]);
    expect(earnedIds(all(2))).not.toContain("perfectionist");
    expect(earnedIds(all(2))).not.toContain("goldStandard");
    expect(earnedIds({ ...all(3), 6: 0 })).not.toContain("goldStandard");
    expect(earnedIds({ ...all(3), 7: 2 })).not.toContain("goldStandard");
    expect(earnedIds({ ...all(1), 1: 3, 2: 3, 3: 3, 4: 3, 7: 3 })).toContain("goldStandard");
    expect(earnedIds(all(3))).toEqual(["firstSteps", "halfway", "roadsEnd", "hardMode", "perfectionist", "goldStandard"]);
  });

  it("are dated from the stored rows and sort among the others by that time", () => {
    const a = build(
      { 1: 2, 2: 1 },
      { firstWonAt: { 1: "2026-11-01T10:00:00Z", 2: "2026-11-02T10:00:00Z" }, updatedAt: { 1: "2026-11-05T10:00:00Z", 2: "2026-11-02T10:00:00Z" } },
    );
    const byId = Object.fromEntries(a.achievements.map((x) => [x.id, x]));
    expect(byId.firstSteps.earnedAt).toBe("2026-11-01T10:00:00Z");
    expect(byId.hardMode.earnedAt).toBe("2026-11-05T10:00:00Z");
    expect(byId.halfway.earnedAt).toBeNull();
    expect(mostRecent(a.achievements, 3).map((x) => x.id)).toEqual(["hardMode", "firstSteps"]);
  });
});

describe("badge pictures", () => {
  const DIR = path.resolve(__dirname, "../../../../public/badges");
  it("every achievement has a picture and the files match exactly", () => {
    const ids = build({}).achievements.map((a) => a.id);
    expect(ids).toHaveLength(16);
    for (const id of ids) {
      const src = badgeSrc(id);
      expect(src, id).toMatch(/^\/badges\/[A-Za-z0-9]+\.webp$/);
      expect(existsSync(path.join(DIR, path.basename(src!)))).toBe(true);
    }
    expect(readdirSync(DIR).filter((f) => f.endsWith(".webp")).sort()).toEqual(BADGE_FILES.map((f) => `${f}.webp`).sort());
  });
  it("the journey ones map to the journey* files, the original ten to their own ids", () => {
    expect(badgeSrc("firstSteps")).toBe("/badges/journeyFirstSteps.webp");
    expect(badgeSrc("goldStandard")).toBe("/badges/journeyGoldStandard.webp");
    expect(badgeSrc("monthWin")).toBe("/badges/monthWin.webp");
    const ten: AchievementId[] = ["profileComplete", "firstGame", "firstWin", "regular", "tenWins", "winStreak3", "dayStreak3", "monthWin", "shitheadOfMonth", "inviteFriends"];
    for (const id of ten) expect(badgeSrc(id)).toBe(`/badges/${id}.webp`);
  });
  it("an id that is not an achievement has no picture, hostile ones included", () => {
    for (const bad of ["", "nope", "constructor", "__proto__", "../x", "firstSteps/../x"]) expect(badgeSrc(bad)).toBeNull();
  });
});

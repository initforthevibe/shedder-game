import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BEATS, ENDING_BEAT_IDS, beatFor, beatToPlay, catchUpBeats, isEndingScene, rewatchBeat, rewatchable, withCatchUp } from "../beats";
import { LEVEL_COUNT } from "../levels";
import type { JourneyProgress } from "../progress";
import { isSceneId, linesOf } from "../scenes";

const passed = (...levels: number[]): JourneyProgress => Object.fromEntries(levels.map((l) => [l, 1])) as JourneyProgress;

describe("the BEATS table (DEV-906)", () => {
  it("has one beat for levels 1 to 10 and the three ending beats for 11, in order, each with a shipped scene", () => {
    expect(BEATS.map((b) => b.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 11, 11]);
    expect(BEATS.filter((b) => b.level === LEVEL_COUNT).map((b) => b.id)).toEqual([...ENDING_BEAT_IDS]);
    for (const b of BEATS) {
      if (b.level < LEVEL_COUNT) expect(b.id).toBe(`beat-${b.level}`);
      expect(b.scene).toBe(b.id);
      expect(isSceneId(b.scene)).toBe(true);
    }
  });

  it("the last level (the finale) starts with part A of the ending (DEV-1175)", () => {
    expect(beatFor(LEVEL_COUNT)?.id).toBe("ending");
    expect(isEndingScene("ending-home")).toBe(true);
    expect(isEndingScene("beat-10")).toBe(false);
    expect(beatFor(LEVEL_COUNT + 1)).toBeNull();
    expect(beatFor(0)).toBeNull();
    expect(beatFor(3)?.id).toBe("beat-3");
  });

  it("the theft clip (beat-1) and the Ace clips of Glitter (beat-5), Harambe (beat-6), the Card Shark (beat-8) and the Reaper (beat-9) are in, served from public/video", () => {
    const withVideo = BEATS.filter((b) => b.video);
    expect(withVideo.map((b) => b.id)).toEqual(["beat-1", "beat-5", "beat-6", "beat-8", "beat-9"]);
    expect(withVideo[0].video!.src).toBe("/video/grandma-theft-cutscene.mp4");
    expect(withVideo[0].video!.poster).toMatch(/^\/video\/grandma-theft-cutscene\.(webp|jpg)$/);
    expect(withVideo[1].video).toMatchObject({ src: "/video/beat-5-glitter-ace.mp4", poster: "/video/beat-5-glitter-ace.webp" });
    expect(withVideo[2].video).toMatchObject({ src: "/video/beat-6-harambe-ace.mp4", poster: "/video/beat-6-harambe-ace.webp" });
    expect(withVideo[3].video).toMatchObject({ src: "/video/beat-8-cardshark-ace.mp4", poster: "/video/beat-8-cardshark-ace.webp" });
    expect(withVideo[4].video).toMatchObject({ src: "/video/beat-9-reaper-ace.mp4", poster: "/video/beat-9-reaper-ace.webp" });
    for (const b of withVideo) expect(b.video!.caption.length).toBeGreaterThan(0);
  });

  it("every clip and poster file exists in public/", () => {
    for (const b of BEATS.filter((x) => x.video)) {
      expect(existsSync(join(process.cwd(), "public", b.video!.src))).toBe(true);
      expect(existsSync(join(process.cwd(), "public", b.video!.poster))).toBe(true);
    }
  });

  it("the first line of every call between levels is Grandma on the phone", () => {
    for (const b of BEATS.filter((x) => !isEndingScene(x.id))) {
      const lines = linesOf(b.scene);
      expect(lines.length).toBeGreaterThanOrEqual(2);
      expect(lines.length).toBeLessThanOrEqual(4);
      expect(lines[0]).toMatchObject({ speaker: "Grandma", avatar: "grandma", tag: "Grandma is calling" });
      for (const l of lines.slice(1)) expect(l).not.toHaveProperty("tag");
    }
  });

  it("the ending unmasks the king, then Grandma says it back, then card night (DEV-1175, owner 2026-12-01)", () => {
    const partA = linesOf("ending");
    expect(partA[0].avatar).toBeNull();
    expect(partA[0].text).toMatch(/royal mask clatters/);
    expect(partA.slice(1).every((l) => l.speaker === "The King")).toBe(true);
    const home = linesOf("ending-home");
    expect(home.some((l) => l.speaker === "Grandma")).toBe(true);
    expect(home[home.length - 1].speaker).toBe("Old Hippie");
    expect(linesOf("ending-cardnight")).toHaveLength(1);
    const lines = ENDING_BEAT_IDS.flatMap((id) => [...linesOf(id)]);
    expect(lines.some((l) => l.speaker === "The King" && l.avatar === "king" && /I love you/.test(l.text))).toBe(true);
    expect(lines.some((l) => l.speaker === "Grandma" && /I love you too/.test(l.text))).toBe(true);
    expect(lines.every((l) => !("tag" in l))).toBe(true);
    expect(lines[lines.length - 1].text).toMatch(/The End\. Shuffle again\?$/);
  });
});

describe("beatToPlay", () => {
  it("nothing before the first pass", () => {
    expect(beatToPlay({}, new Set())).toBeNull();
  });
  it("a passed level with an unseen beat plays it", () => {
    expect(beatToPlay(passed(1), new Set())?.id).toBe("beat-1");
    expect(beatToPlay(passed(1), new Set(["beat-1"]))).toBeNull();
  });
  it("the lowest unseen first, so a reload or a second device never skips one", () => {
    expect(beatToPlay(passed(1, 2, 3), new Set(["beat-2"]))?.id).toBe("beat-1");
    expect(beatToPlay(passed(1, 2, 3), new Set(["beat-1"]))?.id).toBe("beat-2");
    expect(beatToPlay(passed(1, 2, 3), new Set(["beat-1", "beat-2", "beat-3"]))).toBeNull();
  });
  it("a harder star on a beaten level adds nothing (the beat is for the first pass)", () => {
    const p: JourneyProgress = { 1: 3, 2: 2 };
    expect(beatToPlay(p, new Set(["beat-1", "beat-2"]))).toBeNull();
  });
  it("passing the last level calls for no beat", () => {
    const all = passed(...Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1));
    const seen = new Set(BEATS.map((b) => b.id));
    expect(beatToPlay(all, seen)).toBeNull();
  });
  it("the finale's three beats play one after another, and a reload resumes where the player stopped", () => {
    const all = passed(...Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1));
    const calls = BEATS.filter((b) => b.level < LEVEL_COUNT).map((b) => b.id);
    expect(beatToPlay(all, new Set(calls))?.id).toBe("ending");
    expect(beatToPlay(all, new Set([...calls, "ending"]))?.id).toBe("ending-home");
    expect(beatToPlay(all, new Set([...calls, "ending", "ending-home"]))?.id).toBe("ending-cardnight");
  });
  it("a player who saw the old one-scene ending gets the two new parts once", () => {
    const all = passed(...Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1));
    const seen = new Set([...BEATS.filter((b) => b.level < LEVEL_COUNT).map((b) => b.id), "ending"]);
    expect(beatToPlay(all, seen)?.id).toBe("ending-home");
  });
});

describe("the old-player catch-up", () => {
  it("a player who never saw a beat gets only the latest passed one", () => {
    expect(catchUpBeats(passed(1, 2, 3, 4), new Set())).toEqual(["beat-1", "beat-2", "beat-3"]);
    const seen = withCatchUp(passed(1, 2, 3, 4), new Set(["prologue"]));
    expect(beatToPlay(passed(1, 2, 3, 4), seen)?.id).toBe("beat-4");
    expect(seen.has("prologue")).toBe(true);
  });
  it("a new player with one pass loses nothing", () => {
    expect(catchUpBeats(passed(1), new Set())).toEqual([]);
    expect(catchUpBeats({}, new Set())).toEqual([]);
  });
  it("never applies once any beat was seen (the beats after release are played one by one)", () => {
    expect(catchUpBeats(passed(1, 2, 3), new Set(["beat-1"]))).toEqual([]);
  });
  it("a player who finished the road before beats existed gets only the ending, all three parts", () => {
    const all = passed(...Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1));
    expect(catchUpBeats(all, new Set())).toEqual(BEATS.filter((b) => !isEndingScene(b.id)).map((b) => b.id));
    expect(beatToPlay(all, withCatchUp(all, new Set()))?.id).toBe("ending");
  });
  it("does not change the set it was given", () => {
    const seen = new Set<string>();
    withCatchUp(passed(1, 2), seen);
    expect(seen.size).toBe(0);
  });
});

describe("rewatching a clip (DEV-906, owner 2026-11-23)", () => {
  it("a clip is unlocked once its level is passed, and only then", () => {
    expect(rewatchBeat(1, {})).toBeNull();
    expect(rewatchBeat(1, passed(1))?.id).toBe("beat-1");
    expect(rewatchable({}).map((b) => b.id)).toEqual([]);
    expect(rewatchable(passed(1, 2, 3)).map((b) => b.id)).toEqual(["beat-1"]);
    expect(rewatchable(passed(1, 2, 3, 4, 5)).map((b) => b.id)).toEqual(["beat-1", "beat-5"]);
    expect(rewatchable(passed(1, 2, 3, 4, 5, 6)).map((b) => b.id)).toEqual(["beat-1", "beat-5", "beat-6"]);
    expect(rewatchable(passed(1, 2, 3, 4, 5, 6, 7, 8)).map((b) => b.id)).toEqual(["beat-1", "beat-5", "beat-6", "beat-8"]);
    expect(rewatchable(passed(1, 2, 3, 4, 5, 6, 7, 8, 9)).map((b) => b.id)).toEqual(["beat-1", "beat-5", "beat-6", "beat-8", "beat-9"]);
    // The finale has no clip yet, so nothing to rewatch there (it will pick its first beat with a clip, C7).
    expect(rewatchBeat(LEVEL_COUNT, passed(...Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1)))).toBeNull();
  });

  it("a passed level whose beat has no clip, and the finale, offer nothing", () => {
    expect(rewatchBeat(2, passed(1, 2))).toBeNull();
    expect(rewatchBeat(LEVEL_COUNT, passed(LEVEL_COUNT))).toBeNull();
  });
});

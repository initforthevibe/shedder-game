import { describe, expect, it } from "vitest";
import { isRenderableAvatarKey } from "@/lib/avatars";
import { LEVELS } from "../levels";
import { MYSTERY_ALT, MYSTERY_NAME } from "@/lib/avatarMystery";
import { CHARS_PER_SECOND, initialScene, stepScene, visibleChars } from "../sceneFlow";
import { isSceneId, lineLook, linesOf, MAX_LINE_CHARS, nextUnseen, SCENE_IDS, SCENES, sceneFor, sceneToPlay, type SceneLine } from "../scenes";

// Emoji, pictographs and the dingbat/symbol blocks (a plain text check, like the level lines).
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/u;

describe("scene scripts (DEV-825)", () => {
  it("ships the prologue, Grandma's intro, the ten beats between levels and the three-part ending, in story order", () => {
    expect(SCENE_IDS).toEqual(["prologue", "grandma-intro", ...Array.from({ length: 10 }, (_, i) => `beat-${i + 1}`), "ending", "ending-home", "ending-cardnight"]);
    expect(isSceneId("prologue")).toBe(true);
    expect(isSceneId("ace-glitter")).toBe(false);
    expect(isSceneId("toString")).toBe(false);
    expect(isSceneId(undefined)).toBe(false);
  });

  it("ids are unique, slug-shaped and fit the database column", () => {
    expect(new Set(SCENE_IDS).size).toBe(SCENE_IDS.length);
    for (const id of SCENE_IDS) expect(id).toMatch(/^[a-z0-9-]{1,64}$/);
  });

  it("every line is non-empty, at most 140 characters and has no emoji", () => {
    for (const id of SCENE_IDS) {
      expect(linesOf(id).length).toBeGreaterThan(0);
      for (const line of linesOf(id)) {
        expect(line.text.trim().length).toBeGreaterThan(0);
        expect(line.text.length).toBeLessThanOrEqual(MAX_LINE_CHARS);
        expect(line.text).not.toMatch(EMOJI);
        expect(line.speaker).not.toMatch(EMOJI);
      }
    }
  });

  it("the prologue is narration; Grandma has her own picture", () => {
    for (const line of SCENES.prologue.lines) expect(line.avatar).toBeNull();
    expect(SCENES.prologue.lines[0].text).toBe("Long ago, the four Aces of Grandma's favourite deck went missing. Nobody ever found out how.");
    const first = SCENES["grandma-intro"].lines[0];
    expect(first.avatar).toBe("grandma");
    expect(first.speaker).toBe("Grandma");
    expect(first.text).toBe("Sit down, kid. This is my favourite deck, but it has no Aces. I lost them a long while ago.");
    for (const line of SCENES["grandma-intro"].lines) expect(isRenderableAvatarKey(line.avatar)).toBe(true);
  });

  it("the Friendly Stranger joins the table at the end of Grandma's intro, politely and in character, and she mishears him", () => {
    const lines = SCENES["grandma-intro"].lines;
    expect(lines.slice(0, 6).every((l) => l.speaker === "Grandma")).toBe(true);
    expect(lines[5].text).toContain("friendly passerby will join us");
    expect(lines[lines.length - 1]).toMatchObject({ speaker: "Grandma", text: "Nice scarf? Why, thank you, dear. I knitted it myself." });
    const last = lines[lines.length - 2];
    expect(last.avatar).toBe("incognito");
    expect(last.speaker).toBe("Friendly Stranger");
    expect(last.text).toBe("Don't mind me. I'll be gone in a second. Those are some nice cards.");
  });

  it("Grandma explains, right after asking for her Aces, why she cannot go herself (DEV-906)", () => {
    const texts = SCENES["grandma-intro"].lines.map((l) => l.text);
    const ask = texts.findIndex((t) => t.startsWith("Find my Aces for me, sweetie"));
    expect(ask).toBe(2);
    expect(texts[ask + 1]).toMatch(/too old for the road/);
    expect(texts[ask + 2]).toMatch(/knees are weak/);
    expect(texts[ask + 2]).toMatch(/hearing is bad/);
  });

  it("no scene or level line hints that the king is sad or lonely before the end", () => {
    const all = [...SCENE_IDS.flatMap((id) => linesOf(id).map((l) => l.text)), ...LEVELS.flatMap((l) => [l.intro.text, l.outro.text])];
    for (const t of all) expect(t).not.toMatch(/lonel|sad\b|cry|tears|miss(es|ed)? (her|you)/i);
  });

  it("no shipped script before the ending shows a premium character, so none ever needs the mystery", () => {
    for (const id of SCENE_IDS.filter((x) => !x.startsWith("ending"))) for (const line of linesOf(id)) expect(lineLook(line, new Set()).mystery).toBe(false);
  });

  it("the unmasked king is his own journey-only picture (the stranger's face), never blurred, even before anything is unlocked", () => {
    const kingLines = (["ending", "ending-home"] as const).flatMap((id) => linesOf(id).filter((l) => l.speaker === "The King"));
    expect(kingLines.length).toBeGreaterThan(0);
    for (const line of kingLines) {
      expect(line.avatar).toBe("king");
      expect(lineLook(line, new Set()).mystery).toBe(false);
    }
  });
});

describe("sceneFor / nextUnseen / sceneToPlay", () => {
  it("the prologue is for a player with no progress only", () => {
    expect(sceneFor({ kind: "journey-open", hasProgress: false })).toBe("prologue");
    expect(sceneFor({ kind: "journey-open", hasProgress: true })).toBeNull();
  });
  it("level 1 opens Grandma's intro, no other level calls for a scene yet", () => {
    expect(sceneFor({ kind: "level-open", level: 1 })).toBe("grandma-intro");
    for (let level = 2; level <= 11; level++) expect(sceneFor({ kind: "level-open", level })).toBeNull();
  });
  it("a seen scene never replays by itself", () => {
    expect(sceneToPlay({ kind: "journey-open", hasProgress: false }, new Set())).toBe("prologue");
    expect(sceneToPlay({ kind: "journey-open", hasProgress: false }, new Set(["prologue"]))).toBeNull();
    expect(sceneToPlay({ kind: "level-open", level: 1 }, new Set(["prologue"]))).toBe("grandma-intro");
    expect(sceneToPlay({ kind: "level-open", level: 1 }, new Set(["grandma-intro"]))).toBeNull();
  });
  it("nextUnseen takes the first unseen in the order given", () => {
    expect(nextUnseen(["prologue", "grandma-intro"], new Set(["prologue"]))).toBe("grandma-intro");
    expect(nextUnseen(["prologue"], new Set(["prologue"]))).toBeNull();
    expect(nextUnseen([], new Set())).toBeNull();
  });
});

describe("lineLook: the premium mystery rule", () => {
  const king: SceneLine = { speaker: "Lord Shithead", avatar: "lordshithead", text: "Hello." };
  it("a locked premium speaker is a blurred ???", () => {
    const look = lineLook(king, new Set());
    expect(look.mystery).toBe(true);
    expect(look.name).toBe(MYSTERY_NAME);
    expect(look.alt).toBe(MYSTERY_ALT);
  });
  it("an unlocked one is sharp and named; a starter is never hidden", () => {
    expect(lineLook(king, new Set(["lordshithead"]))).toMatchObject({ mystery: false, name: "Lord Shithead" });
    expect(lineLook({ speaker: "Grandma", avatar: "grandma", text: "Hi." }, new Set())).toMatchObject({ mystery: false, name: "Grandma" });
  });
  it("narration has no picture and no name", () => {
    expect(lineLook({ speaker: "", avatar: null, text: "..." }, new Set())).toMatchObject({ avatar: null, name: "", mystery: false });
  });
});

describe("typing pace and the scene state machine", () => {
  it("types about 40 characters a second, capped at the text", () => {
    expect(CHARS_PER_SECOND).toBe(40);
    expect(visibleChars("hello world", 0)).toBe(0);
    expect(visibleChars("hello world", -5)).toBe(0);
    expect(visibleChars("hello world", 100)).toBe(4);
    expect(visibleChars("hello world", 250)).toBe(10);
    expect(visibleChars("hello world", 10_000)).toBe(11);
    expect(visibleChars("", 500)).toBe(0);
  });

  it("a tap while typing completes the line, a tap on a complete line goes on, the last tap ends", () => {
    let s = initialScene(false);
    expect(s).toEqual({ line: 0, complete: false });
    let r = stepScene(s, "tap", 3, false);
    expect(r).toEqual({ state: { line: 0, complete: true }, end: null });
    r = stepScene(r.state, "tap", 3, false);
    expect(r.state).toEqual({ line: 1, complete: false });
    s = { line: 2, complete: false };
    r = stepScene(s, "tap", 3, false);
    expect(r.end).toBeNull();
    r = stepScene(r.state, "tap", 3, false);
    expect(r.end).toEqual({ outcome: "finished" });
  });

  it("finishing the typing completes the line without moving on", () => {
    expect(stepScene({ line: 1, complete: false }, "typed", 3, false)).toEqual({ state: { line: 1, complete: true }, end: null });
    expect(stepScene({ line: 1, complete: true }, "typed", 3, false).state).toEqual({ line: 1, complete: true });
  });

  it("skip ends at once and reports the line", () => {
    expect(stepScene({ line: 0, complete: false }, "skip", 3, false).end).toEqual({ outcome: "skipped", line: 0 });
    expect(stepScene({ line: 2, complete: true }, "skip", 3, false).end).toEqual({ outcome: "skipped", line: 2 });
  });

  it("reduced motion shows every new line whole", () => {
    expect(initialScene(true).complete).toBe(true);
    expect(stepScene({ line: 0, complete: true }, "tap", 3, true).state).toEqual({ line: 1, complete: true });
  });

  it("a one-line scene ends on its first complete tap", () => {
    expect(stepScene({ line: 0, complete: true }, "tap", 1, false).end).toEqual({ outcome: "finished" });
  });
});

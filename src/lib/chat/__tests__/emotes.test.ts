import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EMOTES, emoteUrl, isValidEmote, pickVariant } from "../emotes";

const DIR = path.resolve(__dirname, "../../../../public/emotes");
// The public repo ships without the emote images (see README, "Media not included").
const HAS_IMAGES = existsSync(DIR) && readdirSync(DIR).some((f) => /\.(gif|webp|png|jpe?g)$/i.test(f));

describe("emote manifest", () => {
  it("lists the reactions in order", () => {
    expect(EMOTES.map((e) => e.key)).toEqual([
      "laughing", "crying", "cringing", "unimpressed", "over-it", "big-brain", "pained-smile", "guilty-dog", "disappointed-harambe",
      "surprised-pug", "confused-guy", "confused-girl", "wtf", "confused-obama", "shocked-rogan", "nodding-bale",
      "cackling", "boat-laugh", "panda-rage", "seething", "peaceful-dog", "youre-next",
    ]);
    expect(EMOTES.every((e) => e.label && e.files.length >= 1)).toBe(true);
  });
  it("records a non-empty source for every image", () => {
    for (const e of EMOTES) for (const f of e.files) expect(f.source.trim()).not.toBe("");
  });
  it.skipIf(!HAS_IMAGES)("matches the files in public/emotes exactly", () => {
    const listed = EMOTES.flatMap((e) => e.files.map((f) => f.file)).sort();
    for (const f of listed) expect(existsSync(path.join(DIR, f))).toBe(true);
    const onDisk = readdirSync(DIR).filter((f) => /\.(gif|webp|png|jpe?g)$/i.test(f)).sort();
    expect(onDisk).toEqual(listed);
  });
});

describe("isValidEmote", () => {
  it("accepts a known key with an in-range integer variant", () => {
    expect(isValidEmote("laughing", 0)).toBe(true);
  });
  it("rejects everything else", () => {
    expect(isValidEmote("laughing", 1)).toBe(false);
    expect(isValidEmote("laughing", -1)).toBe(false);
    expect(isValidEmote("laughing", 0.5)).toBe(false);
    expect(isValidEmote("laughing", "0")).toBe(false);
    expect(isValidEmote("puking", 0)).toBe(false);
    expect(isValidEmote("../x", 0)).toBe(false);
    expect(isValidEmote(undefined, undefined)).toBe(false);
  });
});

describe("emoteUrl and pickVariant", () => {
  it("builds a same-origin path", () => {
    expect(emoteUrl("over-it", 0)).toBe("/emotes/over-it.jpg");
  });
  it("picks a variant inside the range", () => {
    expect(pickVariant("crying", () => 0)).toBe(0);
    expect(pickVariant("crying", () => 0.999)).toBe(0);
  });
});

import { expect, test } from "vitest";
import { SOUND_EFFECTS_KEY, SOUND_KEY, SOUND_REMINDERS_KEY, parseSound, readSoundPrefs } from "../soundPref";

test("key", () => {
  expect(SOUND_KEY).toBe("shithead.sound");
});
test("everything except off is on", () => {
  expect(parseSound(null)).toBe(true);
  expect(parseSound("on")).toBe(true);
  expect(parseSound("")).toBe(true);
  expect(parseSound("off")).toBe(false);
});
test("the two group switches have their own per-device keys next to the master key", () => {
  expect(SOUND_REMINDERS_KEY).toBe("shithead.sound.reminders");
  expect(SOUND_EFFECTS_KEY).toBe("shithead.sound.effects");
});
test("without a window (node) every switch reads as off, so nothing is fetched or played", () => {
  expect(readSoundPrefs()).toEqual({ master: false, reminders: false, effects: false });
});

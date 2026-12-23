import { describe, expect, test } from "vitest";
import { SOUND_GROUP, SOUND_KINDS, soundAllowed, type SoundKind, type SoundPrefs } from "../soundGroups";

const prefs = (master: boolean, reminders: boolean, effects: boolean): SoundPrefs => ({ master, reminders, effects });

const REMINDERS: SoundKind[] = ["cricket", "turnStart", "partyBlower", "partyCheer", "shithead", "fanfareStandIn", "tromboneStandIn"];
const EFFECTS: SoundKind[] = ["boom", "faaah", "wow", "swiper", "click", "nominate", "correct", "duck", "eagle", "slapBell", "slapPenalty", "scratch", "rewind", "shuffle", "buzzer", "coins", "knock", "tap", "slam", "drumRoll", "wrongCard", "trombone"];

describe("sound groups", () => {
  test("every sound has a group, and the lists here cover them all", () => {
    expect([...SOUND_KINDS].sort()).toEqual([...REMINDERS, ...EFFECTS, "blip"].sort());
    for (const k of SOUND_KINDS) expect(["reminders", "effects", "master"]).toContain(SOUND_GROUP[k]);
  });
  test("reminders: clock warning, party blower for whoever goes out, shithead reveal and the stand-ins for them", () => {
    for (const k of REMINDERS) expect(SOUND_GROUP[k]).toBe("reminders");
  });
  test("effects: stickers and showdown sounds", () => {
    for (const k of EFFECTS) expect(SOUND_GROUP[k]).toBe("effects");
  });
  test("the confirmation blip follows only the master switch", () => {
    expect(SOUND_GROUP.blip).toBe("master");
    expect(soundAllowed("blip", prefs(true, false, false))).toBe(true);
    expect(soundAllowed("blip", prefs(false, true, true))).toBe(false);
  });
});

describe("soundAllowed", () => {
  test("master off: nothing plays, whatever the groups say", () => {
    for (const k of SOUND_KINDS) expect(soundAllowed(k, prefs(false, true, true))).toBe(false);
  });
  test("everything on: everything plays", () => {
    for (const k of SOUND_KINDS) expect(soundAllowed(k, prefs(true, true, true))).toBe(true);
  });
  test("effects off, reminders on: only the reminders (and the blip) play", () => {
    for (const k of REMINDERS) expect(soundAllowed(k, prefs(true, true, false))).toBe(true);
    for (const k of EFFECTS) expect(soundAllowed(k, prefs(true, true, false))).toBe(false);
  });
  test("reminders off, effects on: the reverse", () => {
    for (const k of EFFECTS) expect(soundAllowed(k, prefs(true, false, true))).toBe(true);
    for (const k of REMINDERS) expect(soundAllowed(k, prefs(true, false, true))).toBe(false);
  });
  test("both groups off: only the blip", () => {
    for (const k of SOUND_KINDS) expect(soundAllowed(k, prefs(true, false, false))).toBe(k === "blip");
  });
});

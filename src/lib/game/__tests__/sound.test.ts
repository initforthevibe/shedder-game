import { expect, test } from "vitest";
import { SLAM_OUTCOME_DELAY_MS, TAP_MAX, remainingDelayMs, tapOffsetsS } from "../momentSounds";

test("a fallback with an offset waits only what is left of it, counted from the original start", () => {
  const startAt = 5 + SLAM_OUTCOME_DELAY_MS / 1000;
  // Early load error: the whole gap is left. After the 150 ms wait: 150 ms. Waited past it: at once.
  expect(remainingDelayMs(startAt, 5)).toBeCloseTo(300);
  expect(remainingDelayMs(startAt, 5.15)).toBeCloseTo(150);
  expect(remainingDelayMs(startAt, 5.45)).toBe(0);
});

test("tap offsets on the audio clock: 90 ms apart, starting at 0, capped at four", () => {
  expect(tapOffsetsS(0)).toEqual([]);
  expect(tapOffsetsS(1)).toEqual([0]);
  const four = tapOffsetsS(4);
  expect(four).toHaveLength(4);
  expect(four[0]).toBe(0);
  four.slice(1).forEach((o, i) => expect(o - four[i]).toBeCloseTo(0.09));
  expect(tapOffsetsS(9)).toHaveLength(TAP_MAX);
  expect(tapOffsetsS(-3)).toEqual([]);
  expect(tapOffsetsS(NaN)).toEqual([]);
});
import {
  DRUM_ROLL_HITS,
  FANFARE_NOTES,
  TROMBONE_NOTES,
  drumHitTimes,
  playDrumRoll,
  playFanfare,
  playSadTrombone,
  armMomentWarmup,
  playMomentSound,
  playPartyBlower,
  stopCricket,
  stopNominate,
  warmMomentSound,
  warmMomentSounds,
  playShitheadReveal,
  playWrongCard,
  warmPartyBlower,
  warmShitheadReveal,
  warmWrongCard,
  stopAllSound,
  armAudioUnlock,
  sequenceLengthMs,
} from "../sound";

test("note tables are non-empty and short", () => {
  expect(FANFARE_NOTES.length).toBeGreaterThan(0);
  expect(TROMBONE_NOTES.length).toBeGreaterThan(0);
  expect(sequenceLengthMs(FANFARE_NOTES)).toBeLessThanOrEqual(2200);
  expect(sequenceLengthMs(TROMBONE_NOTES)).toBeLessThanOrEqual(2200);
  for (const n of [...FANFARE_NOTES, ...TROMBONE_NOTES]) {
    expect(n.freq).toBeGreaterThan(20);
    expect(n.freq).toBeLessThan(5000);
    expect(n.ms).toBeGreaterThan(0);
  }
  expect(DRUM_ROLL_HITS.minGapMs).toBeGreaterThan(0);
});
test("drum hit times speed up and stay inside the length", () => {
  const t = drumHitTimes(2500);
  expect(t.length).toBeGreaterThan(8);
  expect(t[0]).toBe(0);
  for (let i = 1; i < t.length; i++) expect(t[i]).toBeGreaterThan(t[i - 1]);
  expect(t[t.length - 1]).toBeLessThan(2500);
  const first = t[1] - t[0];
  const last = t[t.length - 1] - t[t.length - 2];
  expect(last).toBeLessThan(first);
  expect(drumHitTimes(0)).toEqual([]);
});
test("playing without AudioContext (node) is a silent no-op", () => {
  expect(() => playFanfare()).not.toThrow();
  expect(() => playSadTrombone()).not.toThrow();
  const stop = playDrumRoll(2500);
  expect(() => stop()).not.toThrow();
});
test("the wrong-card sound is a silent no-op without AudioContext (node)", () => {
  expect(() => warmWrongCard()).not.toThrow();
  expect(() => playWrongCard()).not.toThrow();
});
test("the shithead reveal is a silent no-op without AudioContext (node)", () => {
  expect(() => warmShitheadReveal()).not.toThrow();
  expect(() => playShitheadReveal()).not.toThrow();
});
test("the party blower is a silent no-op without AudioContext (node)", () => {
  expect(() => warmPartyBlower()).not.toThrow();
  expect(() => playPartyBlower()).not.toThrow();
});
test("the moment sounds are silent no-ops without AudioContext (node)", async () => {
  for (const id of ["boom", "faaah", "wow", "nominate", "correct", "cricket"] as const) {
    await expect(warmMomentSound(id)).resolves.toBeUndefined();
    expect(() => playMomentSound(id)).not.toThrow();
  }
  await expect(warmMomentSounds()).resolves.toBeUndefined();
  expect(() => stopCricket()).not.toThrow();
  expect(() => stopNominate()).not.toThrow();
  const off = armMomentWarmup();
  expect(() => off()).not.toThrow();
});
test("stopAllSound and armAudioUnlock are safe without a window", () => {
  expect(() => stopAllSound()).not.toThrow();
  const off = armAudioUnlock();
  expect(() => off()).not.toThrow();
});

test("audio is resumed from suspended and from iOS's interrupted state, not when running or closed", async () => {
  const { needsResume } = await import("../sound");
  expect(needsResume("suspended")).toBe(true);
  expect(needsResume("interrupted")).toBe(true);
  expect(needsResume("running")).toBe(false);
  expect(needsResume("closed")).toBe(false);
});

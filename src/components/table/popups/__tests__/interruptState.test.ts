import { describe, expect, test } from "vitest";
import { actInterruptKey, SHEET_BLOCKED_NOTE, sheetBlockedNote } from "../interruptState";

const none = { canSlap: false, counterJokerCardIds: [], nominationTargets: [] };
const v = (phase: string, interrupt: unknown) => ({ phase, interrupt }) as never;

describe("actInterruptKey", () => {
  test("null without an interrupt or when you only watch", () => {
    expect(actInterruptKey(v("turn", null), none as never)).toBeNull();
    expect(actInterruptKey(v("slapWindow", { kind: "slap", deadline: 5 }), none as never)).toBeNull();
  });
  test("keys each act moment", () => {
    expect(actInterruptKey(v("slapWindow", { kind: "slap", deadline: 5 }), { ...none, canSlap: true } as never)).toBe("slap:5");
    expect(
      actInterruptKey(v("jokerStandoff", { kind: "joker", deadline: 7, chain: [0, 1] }), { ...none, counterJokerCardIds: ["j"] } as never),
    ).toBe("joker:7:2");
    expect(
      actInterruptKey(v("aceNomination", { kind: "nomination", deadline: 9, nominator: 0 }), { ...none, nominationTargets: [1] } as never),
    ).toBe("nomination:9");
  });
});

import { interruptAnnouncement } from "../interruptState";

const names = (seat: number) => `P${seat}`;
const full = (phase: string, interrupt: unknown, over: Record<string, unknown> = {}) =>
  ({ phase, interrupt, youSeat: 0, direction: 1, seats: [{ out: false }, { out: false }, { out: false }], ...over }) as never;

describe("interruptAnnouncement", () => {
  test("null without an interrupt", () => {
    expect(interruptAnnouncement(full("turn", null), none as never, names)).toBeNull();
  });
  test("slap: assertive when you can slap, polite when you watch", () => {
    const v = full("slapWindow", { kind: "slap", deadline: 5 });
    expect(interruptAnnouncement(v, { ...none, canSlap: true } as never, names)).toEqual({
      text: "Slap the pile! Press the Slap button.",
      assertive: true,
    });
    expect(interruptAnnouncement(v, none as never, names)).toEqual({ text: "Slap window is open.", assertive: false });
  });
  test("joker: names the thrower and the victim; you eat in your own words", () => {
    const v = full("jokerStandoff", { kind: "joker", deadline: 7, chain: [1] });
    // seat 1 threw, direction 1: seat 2 eats
    expect(interruptAnnouncement(v, none as never, names)).toEqual({
      text: "Joker stand-off. P1 threw a joker. P2 eats the pile unless someone counters.",
      assertive: false,
    });
    const you = full("jokerStandoff", { kind: "joker", deadline: 7, chain: [2] });
    expect(interruptAnnouncement(you, none as never, names)?.text).toContain("You eat the pile unless someone counters.");
  });
  test("joker with a counter available is assertive and adds the prompt", () => {
    const v = full("jokerStandoff", { kind: "joker", deadline: 7, chain: [1] });
    const a = interruptAnnouncement(v, { ...none, counterJokerCardIds: ["j"] } as never, names);
    expect(a?.assertive).toBe(true);
    expect(a?.text).toMatch(/You can counter with a joker\.$/);
  });
  test("nomination: assertive for the nominator, polite with the nominator's name otherwise", () => {
    const v = full("aceNomination", { kind: "nomination", deadline: 9, nominator: 2 });
    expect(interruptAnnouncement(v, { ...none, nominationTargets: [1] } as never, names)).toEqual({
      text: "Pick who answers the ace.",
      assertive: true,
    });
    expect(interruptAnnouncement(v, none as never, names)).toEqual({
      text: "P2 is picking who answers the ace.",
      assertive: false,
    });
  });
});

describe("sheetBlockedNote", () => {
  test("says why a sheet key does nothing while a pop-up needs you", () => {
    expect(sheetBlockedNote(true, "slap:1")).toBe(SHEET_BLOCKED_NOTE);
  });
  test("no note when nothing needs you, or when the tap is a close", () => {
    expect(sheetBlockedNote(true, null)).toBeNull();
    expect(sheetBlockedNote(false, "slap:1")).toBeNull();
  });
});

import { describe, expect, test } from "vitest";
import { actionCue, NO_CUE, type ActionCueInput } from "../actionZone";

const base: ActionCueInput = {
  turnPhase: true, myTurn: true, out: false, interrupt: false, held: false,
  handCount: 3, faceUpCount: 3, holeCount: 3,
};
const cue = (o: Partial<ActionCueInput>) => actionCue({ ...base, ...o });

describe("actionCue", () => {
  test("follows the zone order on your turn", () => {
    expect(cue({})).toEqual({ zone: "hand", dim: false });
    expect(cue({ handCount: 0 })).toEqual({ zone: "faceUp", dim: false });
    expect(cue({ handCount: 0, faceUpCount: 0 })).toEqual({ zone: "hole", dim: false });
    expect(cue({ handCount: 0, faceUpCount: 0, holeCount: 0 })).toEqual({ zone: null, dim: false });
  });
  test("dims your cards while another seat is on turn", () => {
    expect(cue({ myTurn: false })).toEqual({ zone: null, dim: true });
  });
  test("nothing in other phases, when out, in an interrupt or when held", () => {
    expect(cue({ turnPhase: false })).toEqual(NO_CUE);
    expect(cue({ turnPhase: false, myTurn: false })).toEqual(NO_CUE);
    expect(cue({ out: true })).toEqual(NO_CUE);
    expect(cue({ interrupt: true })).toEqual(NO_CUE);
    expect(cue({ interrupt: true, myTurn: false })).toEqual(NO_CUE);
    expect(cue({ held: true })).toEqual(NO_CUE);
    expect(cue({ held: true, myTurn: false })).toEqual(NO_CUE);
  });
});

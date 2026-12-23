import { describe, expect, test } from "vitest";
import { exitBatchIsNew, myExitInBatch, shouldWarmParty } from "../moments/party";

describe("exitBatchIsNew", () => {
  const seats = ["a", "me", "b", "c"];
  test("a PLAYER_OUT for someone not in the seen list is news", () => {
    expect(exitBatchIsNew([{ type: "PLAYER_OUT", seat: 1, position: 1 }], [], seats)).toBe(true);
  });
  test("a late batch whose player the table already saw go out is not news", () => {
    expect(exitBatchIsNew([{ type: "PLAYER_OUT", seat: 1, position: 1 }], ["me"], seats)).toBe(false);
  });
  test("GAME_FINISHED is news only while some result is not yet in the seen list", () => {
    const results = [
      { playerId: "a", position: 1, points: 4, wasShithead: false },
      { playerId: "b", position: 2, points: 0, wasShithead: true },
    ];
    expect(exitBatchIsNew([{ type: "GAME_FINISHED", results }], ["a"], seats)).toBe(true);
    expect(exitBatchIsNew([{ type: "GAME_FINISHED", results }], ["a", "b"], seats)).toBe(false);
  });
  test("an unknown seat counts as news; other events never do", () => {
    expect(exitBatchIsNew([{ type: "PLAYER_OUT", seat: 9, position: 1 }], ["me"], seats)).toBe(true);
    expect(exitBatchIsNew([{ type: "PILE_BURNED", bySeat: 0 }], [], seats)).toBe(false);
  });
});

describe("myExitInBatch", () => {
  test("my own PLAYER_OUT counts", () => {
    expect(myExitInBatch([{ type: "PLAYER_OUT", seat: 1, position: 1 }], 1, "me")).toBe(true);
  });
  test("someone else's PLAYER_OUT does not (its wow or boom must still play)", () => {
    expect(myExitInBatch([{ type: "PLAYER_OUT", seat: 2, position: 1 }], 1, "me")).toBe(false);
  });
  test("the game finishing with me as the shithead counts; with someone else as shithead it does not", () => {
    const res = (shit: string) => [
      { playerId: "me", position: 1, points: 4, wasShithead: shit === "me" },
      { playerId: "x", position: 2, points: 0, wasShithead: shit === "x" },
    ];
    expect(myExitInBatch([{ type: "GAME_FINISHED", results: res("me") }], 1, "me")).toBe(true);
    expect(myExitInBatch([{ type: "GAME_FINISHED", results: res("x") }], 1, "me")).toBe(false);
  });
  test("a spectator never has an exit", () => {
    expect(myExitInBatch([{ type: "PLAYER_OUT", seat: 1, position: 1 }], null, null)).toBe(false);
  });
});

describe("shouldWarmParty from the hand", () => {
  const base = { myId: "me", finished: [] as string[], playing: true };
  const seat = (hand: number, up: number, hole: number) => ({ playerId: "me", handCount: hand, faceUpCount: up, holeCount: hole });
  test("only hand cards left, draw pile empty, at most three: yes", () => {
    expect(shouldWarmParty({ ...base, seats: [seat(2, 0, 0)], drawCount: 0 })).toBe(true);
  });
  test("the draw pile still has cards: no", () => {
    expect(shouldWarmParty({ ...base, seats: [seat(2, 0, 0)], drawCount: 5 })).toBe(false);
  });
  test("draw count unknown: the hand rule does not apply", () => {
    expect(shouldWarmParty({ ...base, seats: [seat(2, 0, 0)] })).toBe(false);
  });
  test("a big hand or cards still on the table: no", () => {
    expect(shouldWarmParty({ ...base, seats: [seat(6, 0, 0)], drawCount: 0 })).toBe(false);
    expect(shouldWarmParty({ ...base, seats: [seat(2, 1, 0)], drawCount: 0 })).toBe(false);
  });
});

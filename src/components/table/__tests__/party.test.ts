import { describe, expect, test } from "vitest";
import { exitInBatch, partyNow, shouldWarmParty, showdownParty } from "../moments/party";

const base = { myId: "me", playerCount: 4, showdownOutIds: [] as string[] };

describe("partyNow", () => {
  test("I win (first out): once, together with the confetti", () => {
    expect(partyNow({ ...base, prevFinished: [], finished: ["me"] })).toBe(true);
  });
  test("someone else wins now: nothing for me (the horn is only audible to the one who finishes)", () => {
    expect(partyNow({ ...base, prevFinished: [], finished: ["a"] })).toBe(false);
  });
  test("someone else goes out second: nothing", () => {
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a", "b"] })).toBe(false);
  });
  test("I go out second", () => {
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a", "me"] })).toBe(true);
  });
  test("I go out third and the game ends: the shithead is appended after me", () => {
    expect(partyNow({ ...base, prevFinished: ["a", "b"], finished: ["a", "b", "me", "x"] })).toBe(true);
  });
  test("someone else goes out third and the game ends: nothing", () => {
    expect(partyNow({ ...base, prevFinished: ["a", "b"], finished: ["a", "b", "c", "me"] })).toBe(false);
  });
  test("two-player game: I win", () => {
    expect(partyNow({ ...base, playerCount: 2, prevFinished: [], finished: ["me", "x"] })).toBe(true);
  });
  test("two-player game: I lose to the winner: only the shithead sound plays", () => {
    expect(partyNow({ ...base, playerCount: 2, prevFinished: [], finished: ["x", "me"] })).toBe(false);
  });
  test("I am last: that is the shithead sound, not this one", () => {
    expect(partyNow({ ...base, prevFinished: ["a", "b"], finished: ["a", "b", "c", "me"] })).toBe(false);
  });
  test("reload with a winner already out, or a later update", () => {
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a"] })).toBe(false);
    expect(partyNow({ ...base, prevFinished: ["me"], finished: ["me", "a"] })).toBe(false);
    const done = ["a", "me", "b", "c"];
    expect(partyNow({ ...base, prevFinished: done, finished: done })).toBe(false);
  });
  test("a new round: full list to empty", () => {
    expect(partyNow({ ...base, prevFinished: ["a", "b", "c", "me"], finished: [] })).toBe(false);
    expect(partyNow({ ...base, prevFinished: ["me", "a", "b", "c"], finished: [] })).toBe(false);
  });
  test("an exit through a showdown out: the sound belongs to the pay-off", () => {
    expect(partyNow({ ...base, prevFinished: [], finished: ["me"], showdownOutIds: ["me"] })).toBe(false);
    expect(partyNow({ ...base, prevFinished: [], finished: ["a"], showdownOutIds: ["a"] })).toBe(false);
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a", "me"], showdownOutIds: ["me"] })).toBe(false);
  });
  test("a showdown that is not my own exit does not silence it (I go out from my hand)", () => {
    // someone else's out showdown is running while I go out second from my hand
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a", "me"], showdownOutIds: ["a"] })).toBe(true);
    // my own "eat" showdown is running (not an out, so no id) while I go out first from my hand
    expect(partyNow({ ...base, prevFinished: [], finished: ["me"], showdownOutIds: [] })).toBe(true);
  });
  test("someone else's out showdown gives me nothing, at the exit or later", () => {
    expect(partyNow({ ...base, prevFinished: [], finished: ["a"], showdownOutIds: ["a"] })).toBe(false);
    expect(partyNow({ ...base, prevFinished: ["a"], finished: ["a", "b"], showdownOutIds: ["b"] })).toBe(false);
  });
  test("I win once: the exit that adds me first plays, the update that follows does not", () => {
    expect(partyNow({ ...base, prevFinished: [], finished: ["me"] })).toBe(true);
    expect(partyNow({ ...base, prevFinished: ["me"], finished: ["me", "a"] })).toBe(false);
  });
  test("spectators hear nothing", () => {
    expect(partyNow({ ...base, myId: null, prevFinished: [], finished: ["a"] })).toBe(false);
  });
});

describe("showdownParty", () => {
  test("only the flipper's own successful flip plays the horn at the pay-off; watchers hear nothing", () => {
    expect(showdownParty({ result: "out", mine: true })).toBe(true);
    expect(showdownParty({ result: "out", mine: false })).toBe(false);
    expect(showdownParty({ result: "eat", mine: true })).toBe(false);
    expect(showdownParty({ result: "eat", mine: false })).toBe(false);
  });
});

describe("exitInBatch", () => {
  test("only a batch that holds a PLAYER_OUT or GAME_FINISHED explains a change of the finishing list", () => {
    expect(exitInBatch([{ type: "PLAYER_OUT", seat: 1, position: 1 }])).toBe(true);
    expect(exitInBatch([{ type: "PILE_BURNED", bySeat: 0 }, { type: "GAME_FINISHED", results: [] }])).toBe(true);
    expect(exitInBatch([{ type: "PILE_BURNED", bySeat: 0 }])).toBe(false);
    expect(exitInBatch([])).toBe(false);
  });
});

describe("shouldWarmParty", () => {
  const seat = (id: string, hand: number, up: number, hole: number) => ({
    playerId: id,
    handCount: hand,
    faceUpCount: up,
    holeCount: hole,
  });
  const quiet = [seat("me", 3, 3, 3), seat("a", 4, 3, 3)];
  const base2 = { myId: "me", finished: [] as string[], playing: true };
  test("nobody is close: no", () => {
    expect(shouldWarmParty({ ...base2, seats: quiet })).toBe(false);
  });
  test("someone else is close, I am not: no (only my own exit needs the file)", () => {
    expect(shouldWarmParty({ ...base2, seats: [...quiet, seat("b", 0, 2, 1)] })).toBe(false);
  });
  test("I have no hand and three table cards: yes", () => {
    expect(shouldWarmParty({ ...base2, seats: [seat("me", 0, 2, 1), seat("a", 4, 3, 3)] })).toBe(true);
  });
  test("four table cards is too early", () => {
    expect(shouldWarmParty({ ...base2, seats: [seat("me", 0, 2, 2), seat("a", 4, 3, 3)] })).toBe(false);
  });
  test("cards in my hand is too early", () => {
    expect(shouldWarmParty({ ...base2, seats: [seat("me", 1, 0, 1)] })).toBe(false);
  });
  test("I am already out: nothing to warm", () => {
    expect(shouldWarmParty({ ...base2, finished: ["me"], seats: [seat("me", 0, 0, 0)] })).toBe(false);
  });
  test("it stays needed after someone else went out", () => {
    expect(shouldWarmParty({ ...base2, finished: ["a"], seats: [seat("me", 0, 1, 1), seat("a", 0, 0, 0)] })).toBe(true);
  });
  test("not playing (swap, finished): no", () => {
    expect(shouldWarmParty({ ...base2, playing: false, seats: [seat("me", 0, 1, 1)] })).toBe(false);
  });
  test("spectators never warm", () => {
    expect(shouldWarmParty({ ...base2, myId: null, seats: [seat("b", 0, 1, 1)] })).toBe(false);
  });
});

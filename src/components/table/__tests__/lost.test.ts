import { describe, expect, test } from "vitest";
import { lostNow, shouldWarmReveal } from "../moments/lost";

describe("lostNow", () => {
  test("I lose now: the last out pushes me in as the shithead", () => {
    expect(lostNow({ prevFinished: ["a", "b"], finished: ["a", "b", "c", "me"], myId: "me", playerCount: 4 })).toBe(true);
  });
  test("one out to complete in one step", () => {
    expect(lostNow({ prevFinished: ["a"], finished: ["a", "b", "c", "me"], myId: "me", playerCount: 4 })).toBe(true);
  });
  test("someone else loses", () => {
    expect(lostNow({ prevFinished: ["a", "b"], finished: ["a", "b", "me", "x"], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("reload of a finished game: no transition", () => {
    const done = ["a", "b", "c", "me"];
    expect(lostNow({ prevFinished: done, finished: done, myId: "me", playerCount: 4 })).toBe(false);
  });
  test("a new round after a finished one", () => {
    expect(lostNow({ prevFinished: ["a", "b", "c", "me"], finished: [], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("two-player game: I lose", () => {
    expect(lostNow({ prevFinished: [], finished: ["x", "me"], myId: "me", playerCount: 2 })).toBe(true);
  });
  test("two-player game: I win", () => {
    expect(lostNow({ prevFinished: [], finished: ["me", "x"], myId: "me", playerCount: 2 })).toBe(false);
  });
  test("I went out first", () => {
    expect(lostNow({ prevFinished: ["me"], finished: ["me", "a", "b", "x"], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("a game still going is not a loss", () => {
    expect(lostNow({ prevFinished: ["a"], finished: ["a", "b"], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("spectators never lose", () => {
    expect(lostNow({ prevFinished: ["a", "b"], finished: ["a", "b", "c", "x"], myId: null, playerCount: 4 })).toBe(false);
  });
});

describe("shouldWarmReveal", () => {
  test("down to two players, me among them", () => {
    expect(shouldWarmReveal({ finished: ["a", "b"], myId: "me", playerCount: 4 })).toBe(true);
  });
  test("three still in is too early", () => {
    expect(shouldWarmReveal({ finished: ["a"], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("a two-player game is down to two from the start", () => {
    expect(shouldWarmReveal({ finished: [], myId: "me", playerCount: 2 })).toBe(true);
  });
  test("I am already out", () => {
    expect(shouldWarmReveal({ finished: ["me", "a"], myId: "me", playerCount: 4 })).toBe(false);
  });
  test("spectators do not warm", () => {
    expect(shouldWarmReveal({ finished: ["a", "b"], myId: null, playerCount: 4 })).toBe(false);
  });
});

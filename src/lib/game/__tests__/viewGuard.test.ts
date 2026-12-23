import { describe, expect, test } from "vitest";
import { acceptView, isCurrentGame } from "../viewGuard";

describe("acceptView", () => {
  const base = { currentGameId: "g2", responseGameId: "g2", shownVersion: 5, incomingVersion: 6 };
  test("a newer view of the current game is accepted", () => {
    expect(acceptView(base)).toBe(true);
  });
  test("the same version is accepted (a refetch of an unchanged game)", () => {
    expect(acceptView({ ...base, incomingVersion: 5 })).toBe(true);
  });
  test("an older view, from a slower fetch that lost the race, is ignored", () => {
    expect(acceptView({ ...base, incomingVersion: 4 })).toBe(false);
  });
  test("a response for a game that is no longer current (RUN IT BACK) is ignored, whatever its version", () => {
    expect(acceptView({ ...base, responseGameId: "g1", incomingVersion: 99 })).toBe(false);
  });
  test("nothing shown yet for this game: anything of the current game is accepted, even a low version", () => {
    expect(acceptView({ ...base, shownVersion: null, incomingVersion: 0 })).toBe(true);
  });
  test("a new game starts its versions over: after the reset a low version is accepted", () => {
    // the old game showed version 40; the reset made shownVersion null for the new game
    expect(acceptView({ currentGameId: "g2", responseGameId: "g2", shownVersion: null, incomingVersion: 1 })).toBe(true);
  });
});

describe("isCurrentGame", () => {
  test("the same game id is current", () => {
    expect(isCurrentGame("g2", "g2")).toBe(true);
  });
  test("a request made for the old game (RUN IT BACK changed the id) is not current", () => {
    expect(isCurrentGame("g2", "g1")).toBe(false);
  });
});

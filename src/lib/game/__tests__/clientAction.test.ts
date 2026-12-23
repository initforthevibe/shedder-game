import { describe, expect, it } from "vitest";
import { validateClientAction } from "../clientAction";

describe("live action route parser", () => {
  it("only accepts shared Tricks and strips seat, timing and grant overrides", () => {
    for (const type of ["blockJoker", "extraDraw"]) {
      expect(validateClientAction({ type, seat: 1, at: 1, draws: 99 })).toEqual({ type });
    }
    expect(validateClientAction({ type: "trick", move: { kind: "peek" } })).toBeNull();
    expect(validateClientAction({ type: "nonsense" })).toBeNull();
  });

  it("still accepts the ordinary actions", () => {
    expect(validateClientAction({ type: "pickUpPile" })).toEqual({ type: "pickUpPile" });
    expect(validateClientAction({ type: "acceptJoker" })).toEqual({ type: "acceptJoker" });
  });
});

import { describe, expect, it } from "vitest";
import { validateClientAction } from "../clientAction";

describe("live action route parser", () => {
  it("refuses the journey power-up actions exactly like an unknown type", () => {
    expect(validateClientAction({ type: "blockJoker" })).toBeNull();
    expect(validateClientAction({ type: "extraDraw" })).toBeNull();
    expect(validateClientAction({ type: "nonsense" })).toBeNull();
  });

  it("still accepts the ordinary actions", () => {
    expect(validateClientAction({ type: "pickUpPile" })).toEqual({ type: "pickUpPile" });
    expect(validateClientAction({ type: "acceptJoker" })).toEqual({ type: "acceptJoker" });
  });
});

import { describe, expect, it } from "vitest";
import { isHoldingView, pickDisplayView } from "../moments/heldView";
import { SHOWDOWN_RELEASE_AT } from "../moments/showdown";

const live = { v: 2 };
const held = { v: 1 };

describe("pickDisplayView", () => {
  it("shows the held view during the build-up", () => {
    expect(pickDisplayView({ live, held, phase: "suspense" })).toBe(held);
  });
  it("shows the live view from the pay-off on", () => {
    expect(pickDisplayView({ live, held, phase: "payoff" })).toBe(live);
  });
  it("shows the live view when no showdown runs", () => {
    expect(pickDisplayView({ live, held, phase: null })).toBe(live);
    expect(pickDisplayView({ live, held, phase: undefined })).toBe(live);
  });
  it("shows the live view when nothing is held (a reload mid-game)", () => {
    expect(pickDisplayView({ live, held: null, phase: "suspense" })).toBe(live);
    expect(pickDisplayView({ live, held: undefined, phase: "suspense" })).toBe(live);
  });
  it("follows a newer live view once released", () => {
    const newer = { v: 3 };
    expect(pickDisplayView({ live: newer, held, phase: "suspense" })).toBe(held);
    expect(pickDisplayView({ live: newer, held, phase: "payoff" })).toBe(newer);
  });
  it("is released at the pay-off start", () => {
    expect(SHOWDOWN_RELEASE_AT).toBe("payoff");
    expect(isHoldingView({ held, phase: "payoff" })).toBe(false);
  });
});

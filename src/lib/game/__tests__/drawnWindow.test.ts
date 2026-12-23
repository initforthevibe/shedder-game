import { describe, expect, it } from "vitest";
import type { GameView, LegalActions } from "@/engine";
import { closeDrawnWindow, resolvableStealDeadline } from "../drawnWindow";

const drawn: GameView["steal"] = { kind: "drawn", deadline: 5000, rank: "7", seat: 0, cardIds: ["7d"] };
const view = (steal: GameView["steal"]) => ({ steal }) as unknown as GameView;
const legal = { stealCardIds: ["7d"] } as unknown as LegalActions;

describe("closeDrawnWindow (DEV-1172)", () => {
  it("leaves an open drawn window alone until its own deadline is closed", () => {
    expect(closeDrawnWindow(view(drawn), legal, null).view?.steal).toEqual(drawn);
    expect(closeDrawnWindow(view(drawn), legal, 4000).view?.steal).toEqual(drawn); // an older window
  });
  it("hides the window and its card once the client closed that deadline", () => {
    const r = closeDrawnWindow(view(drawn), legal, 5000);
    expect(r.view?.steal).toBeNull();
    expect(r.legal?.stealCardIds).toEqual([]);
  });
  it("never touches a four-of-a-kind window", () => {
    const four = { kind: "fourKind", deadline: 5000, rank: "7", need: 2 } as const;
    expect(closeDrawnWindow(view(four), legal, 5000).view?.steal).toEqual(four);
  });
});

describe("resolvableStealDeadline", () => {
  it("never wakes the server for a drawn window, which closes silently", () => {
    expect(resolvableStealDeadline(view(drawn))).toBe(0);
    expect(resolvableStealDeadline(view({ kind: "counterEight", deadline: 9000, actor: 1 }))).toBe(9000);
    expect(resolvableStealDeadline(view(null))).toBe(0);
  });
});

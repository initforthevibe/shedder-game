import { expect, test } from "vitest";
import { SEAT_REACTION_MS } from "../seatReaction";

test("a seat reaction stays on screen for 3 seconds", () => {
  expect(SEAT_REACTION_MS).toBe(3000);
});

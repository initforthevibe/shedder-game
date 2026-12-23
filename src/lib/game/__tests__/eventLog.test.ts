import { expect, test } from "vitest";
import { eventLineFor } from "../eventLog";
import type { Card, GameEvent } from "@/engine";

const nameOf = (s: number) => (s === 0 ? "You" : `P${s}`);
const line = (e: GameEvent) => eventLineFor(e, nameOf);

test("maps the common events to text", () => {
  expect(line({ type: "PLAYED", seat: 0, cards: [{ id: "x", rank: "7", suit: "S" } as Card] })?.text).toBe("You played 7");
  expect(line({ type: "PICKED_UP", seat: 1, count: 4 })?.text).toBe("P1 ate the pile (4) 💩");
  expect(line({ type: "MISPLAY_EATEN", seat: 0, rank: "K", count: 3 })?.text).toBe("You misplayed K — ate the pile (3) 💩");
  expect(line({ type: "PILE_BURNED", bySeat: 2 })?.text).toBe("🔥 P2 burned the pile");
  expect(line({ type: "PLAYERS_SKIPPED", count: 2 })?.text).toBe("Skipped 2");
  expect(line({ type: "DIRECTION_REVERSED" })?.text).toBe("Direction reversed ⟲");
  expect(line({ type: "TURN_STOLEN", seat: 1, rank: "9" })?.text).toBe("P1 STOLE the turn (four 9s)");
  expect(line({ type: "COUNTER_EIGHT", seat: 1, count: 2 })?.text).toBe("P1 countered with 2 eights");
  expect(line({ type: "NOMINATED", bySeat: 0, targetSeat: 1 })?.text).toBe("You nominated P1");
  expect(line({ type: "PLAYER_OUT", seat: 1, position: 1 })?.text).toBe("P1 is OUT (#1)");
});

test("TAX_APPLIED → a stupid-tax line", () => {
  const out = line({ type: "TAX_APPLIED", fromPlayerId: "s", toPlayerId: "w" });
  expect(out?.text).toContain("tax");
});

test("returns null for non-log structural events", () => {
  expect(line({ type: "SWAP_LOCKED", seat: 0 })).toBeNull();
  expect(line({ type: "STEAL_WINDOW_OPENED", rank: "9", need: 1, deadline: 0 })).toBeNull();
  expect(line({ type: "SLAP_WINDOW_OPENED", deadline: 0 })).toBeNull();
});

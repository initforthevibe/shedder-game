import { describe, expect, test } from "vitest";
import { jokerVictimSeat } from "../jokerVictim";

const seats = (outs: boolean[]) => outs.map((out) => ({ out }));
const view = (outs: boolean[], direction: 1 | -1 = 1) =>
  ({ seats: seats(outs), direction }) as Parameters<typeof jokerVictimSeat>[0];

describe("jokerVictimSeat", () => {
  test("one joker thrown by seat 0 of four, direction 1: seat 1 eats", () => {
    expect(jokerVictimSeat(view([false, false, false, false]), [0])).toBe(1);
  });
  test("direction -1: seat 3 eats", () => {
    expect(jokerVictimSeat(view([false, false, false, false], -1), [0])).toBe(3);
  });
  test("skips a seat that is out", () => {
    expect(jokerVictimSeat(view([false, true, false, false]), [0])).toBe(2);
  });
  test("chain [0, 2]: seat 0 eats", () => {
    expect(jokerVictimSeat(view([false, false, false, false]), [0, 2])).toBe(0);
  });
  test("chain [0, 2, 3]: seat 2 eats", () => {
    expect(jokerVictimSeat(view([false, false, false, false]), [0, 2, 3])).toBe(2);
  });
  test("direction -1 with a seat out on the way: skips it backwards", () => {
    // thrower 0 of four, going backwards: seat 3 is out, so seat 2 eats
    expect(jokerVictimSeat(view([false, false, false, true], -1), [0])).toBe(2);
  });
  test("every other seat out: the thrower is returned (nobody else can eat)", () => {
    expect(jokerVictimSeat(view([false, true, true, true]), [0])).toBe(0);
    expect(jokerVictimSeat(view([false, true, true, true], -1), [0])).toBe(0);
  });
});

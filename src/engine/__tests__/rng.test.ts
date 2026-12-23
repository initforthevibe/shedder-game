import { describe, expect, test } from "vitest";
import { seedToState, randInt, shuffle } from "../rng";

describe("seeded rng", () => {
  test("same seed gives identical sequences", () => {
    const a = seedToState("game-42");
    const b = seedToState("game-42");
    expect(randInt(a, 1000).value).toBe(randInt(b, 1000).value);
  });

  test("different seeds diverge", () => {
    const seq = (seed: string) => {
      let st = seedToState(seed);
      const out: number[] = [];
      for (let i = 0; i < 8; i++) {
        const r = randInt(st, 1_000_000);
        out.push(r.value);
        st = r.state;
      }
      return out;
    };
    expect(seq("a")).not.toEqual(seq("b"));
  });

  test("randInt stays in range and advances state", () => {
    let st = seedToState("range");
    for (let i = 0; i < 200; i++) {
      const r = randInt(st, 7);
      expect(r.value).toBeGreaterThanOrEqual(0);
      expect(r.value).toBeLessThan(7);
      expect(r.state).not.toBe(st);
      st = r.state;
    }
  });

  test("shuffle is a deterministic permutation and does not mutate input", () => {
    const input = Array.from({ length: 52 }, (_, i) => i);
    const frozen = [...input];
    const a = shuffle(input, seedToState("s"));
    const b = shuffle(input, seedToState("s"));
    expect(input).toEqual(frozen);
    expect(a.items).toEqual(b.items);
    expect([...a.items].sort((x, y) => x - y)).toEqual(frozen);
    expect(a.items).not.toEqual(frozen); // astronomically unlikely to be identity
  });
});

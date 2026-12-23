/** Hash a string seed into a 32-bit PRNG state (xmur3 finalizer). */
export function seedToState(seed: string): number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

/** One mulberry32 step. Returns a float in [0,1) and the next state. */
export function nextFloat(state: number): { value: number; state: number } {
  const t = (state + 0x6d2b79f5) >>> 0;
  let x = t;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  // state advances as a counter (t); x is the scrambled output only — do not return x as state
  return { value: ((x ^ (x >>> 14)) >>> 0) / 4294967296, state: t };
}

export function randInt(state: number, maxExclusive: number): { value: number; state: number } {
  const r = nextFloat(state);
  return { value: Math.floor(r.value * maxExclusive), state: r.state };
}

/** Fisher–Yates on a copy. Returns the shuffled copy and the advanced state. */
export function shuffle<T>(items: T[], state: number): { items: T[]; state: number } {
  const out = [...items];
  let st = state;
  for (let i = out.length - 1; i > 0; i--) {
    const r = randInt(st, i + 1);
    st = r.state;
    [out[i], out[r.value]] = [out[r.value], out[i]];
  }
  return { items: out, state: st };
}

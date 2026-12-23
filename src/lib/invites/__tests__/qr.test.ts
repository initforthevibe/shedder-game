import { describe, expect, it } from "vitest";
import { QUIET_ZONE, qrMatrix, qrPath, qrViewSize } from "../qr";

const ROOM = "https://www.shithead.eu/room/0b8f3c2e-1111-4222-8333-444455556666";

describe("qrMatrix", () => {
  it("is square, with the three finder patterns in the corners", () => {
    const m = qrMatrix(ROOM);
    const n = m.length;
    expect(n).toBeGreaterThanOrEqual(21);
    expect(n % 4).toBe(1); // QR sizes are 21 + 4k
    for (const row of m) expect(row.length).toBe(n);
    // The finder pattern: a 7x7 ring with a 3x3 core. Check top-left, top-right, bottom-left.
    for (const [r0, c0] of [
      [0, 0],
      [0, n - 7],
      [n - 7, 0],
    ]) {
      expect(m[r0][c0]).toBe(true);
      expect(m[r0 + 6][c0 + 6]).toBe(true);
      expect(m[r0 + 3][c0 + 3]).toBe(true);
      expect(m[r0 + 1][c0 + 1]).toBe(false);
    }
  });

  it("is deterministic", () => {
    expect(qrMatrix(ROOM)).toEqual(qrMatrix(ROOM));
    expect(qrMatrix(ROOM)).not.toEqual(qrMatrix(`${ROOM}x`));
  });
});

describe("qrPath", () => {
  it("draws every dark module once, inside the quiet zone", () => {
    const m = qrMatrix(ROOM);
    const dark = m.flat().filter(Boolean).length;
    const path = qrPath(m);
    let area = 0;
    for (const match of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)) {
      const [x, y, w, back] = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
      expect(w).toBe(back);
      expect(x).toBeGreaterThanOrEqual(QUIET_ZONE);
      expect(y).toBeGreaterThanOrEqual(QUIET_ZONE);
      expect(x + w).toBeLessThanOrEqual(m.length + QUIET_ZONE);
      area += w;
    }
    expect(area).toBe(dark);
  });

  it("view size adds the quiet zone on both sides", () => {
    const m = qrMatrix(ROOM);
    expect(qrViewSize(m)).toBe(m.length + 8);
  });
});

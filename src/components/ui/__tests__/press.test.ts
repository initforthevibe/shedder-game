import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { PRESS, PRESS_CLASS, pressOffsets } from "../press";

describe("pressOffsets", () => {
  it("large pills: 6 down, 3 left on hover, flat when pressed", () => {
    expect(pressOffsets(6)).toMatchObject({
      shadow: { rest: 6, hover: 3, active: 0 },
      translate: { rest: 0, hover: 3, active: 6 },
    });
  });
  it("the default depth of 5", () => {
    expect(pressOffsets(5)).toMatchObject({
      shadow: { rest: 5, hover: 3, active: 0 },
      translate: { rest: 0, hover: 2, active: 5 },
    });
  });
  it("small chips and round table buttons: 3", () => {
    expect(pressOffsets(3)).toMatchObject({
      shadow: { rest: 3, hover: 2, active: 0 },
      translate: { rest: 0, hover: 1, active: 3 },
    });
  });
  it("the shadow's lower edge never moves", () => {
    for (const depth of Object.values(PRESS.depth)) {
      const o = pressOffsets(depth);
      expect(o.translate.hover + o.shadow.hover).toBe(depth);
      expect(o.translate.active + o.shadow.active).toBe(depth);
    }
  });
});

describe("globals.css matches the helper", () => {
  const css = readFileSync(join(__dirname, "../../../app/globals.css"), "utf8");
  for (const size of Object.keys(PRESS.depth) as (keyof typeof PRESS.depth)[]) {
    it(`ft-press-${size} sets the depth and the hover shadow`, () => {
      const depth = PRESS.depth[size];
      const m = css.match(new RegExp(`\\.ft-press-${size}\\s*\\{\\s*--press:\\s*(\\d+)px;\\s*--press-h:\\s*(\\d+)px;`));
      expect(m, `.ft-press-${size} rule`).not.toBeNull();
      expect(Number(m![1])).toBe(depth);
      expect(Number(m![2])).toBe(pressOffsets(depth).shadow.hover);
      expect(PRESS_CLASS[size]).toBe(`ft-press ft-press-${size}`);
    });
  }
});

describe("key sides", () => {
  const css = readFileSync(join(__dirname, "../../../app/globals.css"), "utf8");
  it("every key's side is the outline colour: one ink default, no per-tone side tokens or rules", () => {
    expect(css).toContain("--press-side: var(--color-ft-ink);");
    expect(css).not.toMatch(/--color-ft-[a-z]+-side/);
    expect(css.match(/--press-side:/g)).toHaveLength(1);
  });
});

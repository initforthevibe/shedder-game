import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

describe("power-ups are spent only on a passed level (DEV-1165)", () => {
  test("recordSpent is called from JourneyResult only, under a won result", () => {
    const callers = walk(join(process.cwd(), "src"))
      .filter((p) => !p.endsWith("powerUpStore.ts"))
      .filter((p) => /\brecordSpent\(/.test(readFileSync(p, "utf8")));
    expect(callers.map((p) => p.split("/").pop())).toEqual(["JourneyResult.tsx"]);
    const src = readFileSync(callers[0], "utf8");
    const i = src.indexOf("recordSpent(");
    const won = src.indexOf("if (result.won)");
    const lost = src.indexOf("} else {", won);
    expect(won).toBeGreaterThan(-1);
    expect(i).toBeGreaterThan(won);
    expect(i).toBeLessThan(lost);
  });
});

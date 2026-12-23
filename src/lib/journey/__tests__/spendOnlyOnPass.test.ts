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

describe("permanent Trick ownership", () => {
  test("no result debits the old inventory", () => {
    const callers = walk(join(process.cwd(), "src"))
      .filter((p) => !p.endsWith("powerUpStore.ts"))
      .filter((p) => /\brecordSpent\(/.test(readFileSync(p, "utf8")));
    expect(callers).toEqual([]);
  });
});

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

/**
 * `.ft-press::before` is the key's hit area (see globals.css) and is absolutely placed, so the key itself
 * must be positioned. Every class string with the `ft-press` key class (or built from PRESS_CLASS) must also
 * hold relative, absolute, fixed or sticky. PillButton adds `relative` itself and is not scanned.
 *
 * The side colour is always ink (`--press-side`), so no selector depends on how a face colour is written
 * (`bg-ft-*` or `!bg-ft-*`); nothing to guard there.
 */
const SRC = join(__dirname, "../../..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "__tests__" ? [] : files(p);
    return /\.tsx?$/.test(name) ? [p] : [];
  });
}

/** Blank out comments (keeping line breaks) so a quoted `ft-press` in a comment is not scanned. Strings are
 * skipped whole, so a `//` inside one (a URL) is not taken for a comment. */
function stripComments(text: string): string {
  return text.replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) =>
    m[0] === "/" ? m.replace(/[^\n]/g, " ") : m,
  );
}

/** Class strings that carry the key class but no positioning class. */
function unpositionedKeys(text: string): string[] {
  const bad: string[] = [];
  for (const m of stripComments(text).matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)) {
    const str = m[2];
    const isKey = /(^|\s)ft-press(\s|$)/.test(str) || /\$\{PRESS_CLASS\b/.test(str);
    if (isKey && !/(^|\s)(relative|absolute|fixed|sticky)(\s|$)/.test(str)) bad.push(str.slice(0, 80));
  }
  return bad;
}

it("every ft-press key class string is positioned", () => {
  const bad: string[] = [];
  for (const file of files(SRC)) {
    if (file.endsWith("components/ui/press.ts")) continue; // defines PRESS_CLASS itself
    for (const str of unpositionedKeys(readFileSync(file, "utf8"))) bad.push(`${file.replace(SRC, "src")}: ${str}`);
  }
  expect(bad).toEqual([]);
});

it("the scan ignores comments but still catches real strings", () => {
  expect(unpositionedKeys('// "ft-press rounded"\nconst a = 1;')).toEqual([]);
  expect(unpositionedKeys('/* "ft-press rounded" */ const a = 1;')).toEqual([]);
  expect(unpositionedKeys('const u = "https://x.y"; const c = "ft-press rounded";')).toEqual(["ft-press rounded"]);
  expect(unpositionedKeys('const c = "ft-press relative rounded";')).toEqual([]);
});

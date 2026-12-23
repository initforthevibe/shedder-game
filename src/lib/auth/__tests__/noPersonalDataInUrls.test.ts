import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// DEV-564: personal data (email, player name) is never put in a URL. A static check over the
// auth-facing app code: no URL builder or redirect call is handed those fields, no literal query
// string carries them, and no page reads them from the query string.

const ROOT = join(process.cwd(), "src/app");
const DIRS = ["join", "login", "auth", "welcome", "account"];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(entry) ? [path] : [];
  });
}

const files = DIRS.flatMap((d) => sources(join(ROOT, d)));
// Comments stripped, so documentation may mention these words.
const code = (f: string) =>
  readFileSync(f, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("no personal data in URLs", () => {
  it("finds the files it is meant to check", () => {
    expect(files.length).toBeGreaterThan(8);
  });

  it("never passes an email or name field to a URL builder or redirect", () => {
    const builder = /\b(joinUrl|loginUrl|withNext|stepUrl|URLSearchParams|redirect)\s*\(([^;]*)/g;
    const field = /\b(email|name|display_name|displayName)\b\s*[,:}=)]/;
    const hits: string[] = [];
    for (const f of files) {
      for (const m of code(f).matchAll(builder)) {
        if (field.test(m[2] ?? "")) hits.push(`${f}: ${m[0].slice(0, 80)}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("builds no params record that holds an email or name (the old `back` objects)", () => {
    const record = /Record<string,\s*string>\s*=\s*([^;]*)/g;
    const field = /\b(email|name|display_name)\b/;
    const hits: string[] = [];
    for (const f of files) {
      for (const m of code(f).matchAll(record)) if (field.test(m[1] ?? "")) hits.push(`${f}: ${m[0].slice(0, 80)}`);
    }
    expect(hits).toEqual([]);
  });

  it("has no literal query string with email or name", () => {
    const literal = /[?&](email|name|display_name)=/;
    expect(files.filter((f) => literal.test(code(f)))).toEqual([]);
  });

  it("no page reads email or name from searchParams", () => {
    const typed = /searchParams:\s*Promise<\{[^}]*\b(email|name|display_name)\??:/;
    const pages = files.filter((f) => f.endsWith("page.tsx"));
    expect(pages.filter((f) => typed.test(code(f).replace(/\n/g, " ")))).toEqual([]);
  });
});

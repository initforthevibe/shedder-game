import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { presetRuleset, toStoredRuleset } from "../customRuleset";

// DEV-1003: migration 0042 publishes the official Advanced ruleset. No database in tests, so the
// migration text is pinned: its JSON must equal the Advanced preset the engine plays.
const raw = readFileSync(
  path.resolve(__dirname, "../../../../supabase/migrations/0042_official_advanced_ruleset.sql"),
  "utf8",
);
const code = raw.replace(/--[^\n]*/g, "");
/** The SQL with dollar-quoted bodies blanked, so their inner semicolons do not count as statements. */
const outer = code.replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, "$$$$");

describe("migration 0042 official Advanced ruleset", () => {
  it("is nothing but header comments plus SQL statements", () => {
    const stray = raw
      .split("\n")
      .filter((l) => l.trim() !== "" && !l.trim().startsWith("--"))
      .map((l) => l.trim());
    expect(stray[0]).toMatch(/^alter table public\.published_rulesets/i);
    const header = raw.split("\n").findIndex((l) => l.trim() !== "" && !l.trim().startsWith("--"));
    expect(raw.split("\n").slice(0, header).every((l) => l.trim() === "" || l.trim().startsWith("--"))).toBe(true);
    expect(code.trim().startsWith("alter table")).toBe(true);
    // alter table, insert, create or replace function, revoke.
    expect(outer.match(/;/g)!.length).toBe(4);
    const firstSql = raw.split("\n").findIndex((l) => l.trim() !== "" && !l.trim().startsWith("--"));
    expect(raw.split("\n").slice(firstSql).some((l) => l.trim().startsWith("--"))).toBe(false);
  });

  it("adds the official column", () => {
    expect(code).toMatch(/add column if not exists official boolean not null default false/i);
  });

  it("inserts Advanced with a null author, official, guarded by where not exists", () => {
    expect(code).toMatch(/insert into public\.published_rulesets \(author_id, name, ruleset, official\)/i);
    expect(code).toMatch(/select null,\s*'Advanced'/i);
    expect(code).toMatch(/where not exists \(select 1 from public\.published_rulesets where official\)/i);
    expect(code).toMatch(/\$json\$::jsonb,\s*true/i);
  });

  it("stores exactly the Advanced preset", () => {
    const m = code.match(/\$json\$([\s\S]*?)\$json\$/);
    expect(m).not.toBeNull();
    expect(JSON.parse(m![1])).toEqual(toStoredRuleset(presetRuleset("advanced")));
  });

  it("drops nothing and never rewrites a ruleset", () => {
    expect(code).not.toMatch(/\bdrop\b/i);
    expect(code).not.toMatch(/update\s[^;]*set\s+ruleset/i);
    // The only update is the auto-hide flipping `hidden`, never on an official row.
    const updates = code.match(/update\s[^;]*;/gi) ?? [];
    expect(updates.map((u) => u.replace(/\s+/g, " ").trim())).toEqual([
      "update public.published_rulesets set hidden = true where id = new.ruleset_id and not official;",
    ]);
  });

  it("keeps the 0019 auto-hide trigger function's signature and attributes, and exempts official rows", () => {
    const fn = code.match(/create or replace function public\.published_ruleset_auto_hide\(\)([\s\S]*?)\$\$;/i);
    expect(fn).not.toBeNull();
    expect(fn![1]).toMatch(/^\s*returns trigger\s+language plpgsql\s+security definer\s+set search_path = ''\s+as \$\$/i);
    expect(fn![1]).toMatch(/where id = new\.ruleset_id and not official;/i);
    expect(fn![1]).toMatch(/return null;/i);
    expect(code).toMatch(/revoke all on function public\.published_ruleset_auto_hide\(\) from public, anon, authenticated;/i);
  });
});

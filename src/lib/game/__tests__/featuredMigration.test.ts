import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// DEV-1282: migration 0046 adds published_rulesets.featured_at and keeps featured rulesets out of
// the report auto-hide. No database in tests, so the migration text is pinned.
const raw = readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/0046_featured_rulesets.sql"), "utf8");
const code = raw.replace(/--[^\n]*/g, "");

describe("migration 0046 featured rulesets", () => {
  it("adds a guarded nullable featured_at timestamptz", () => {
    expect(code).toMatch(/add column if not exists featured_at timestamptz/i);
    expect(code).not.toMatch(/featured_at timestamptz not null/i);
  });

  it("says to apply it before deploying", () => {
    expect(raw).toMatch(/apply before deploying/i);
  });

  it("replaces the auto-hide function keeping the 0042 attributes and skipping featured rows", () => {
    expect(code).toMatch(/create or replace function public\.published_ruleset_auto_hide\(\)\s+returns trigger\s+language plpgsql\s+security definer\s+set search_path = ''/i);
    const body = code.slice(code.indexOf("published_ruleset_auto_hide"));
    expect(body).toMatch(/and not official and featured_at is null/i);
    expect(code).toMatch(/revoke all on function public\.published_ruleset_auto_hide\(\) from public, anon, authenticated/i);
  });

  it("grants the browser roles nothing on the column", () => {
    expect(code).not.toMatch(/grant /i);
  });
});

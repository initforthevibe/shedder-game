import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// The PostHog warehouse reads these views. This allow-list is the privacy contract: ids
// (pseudonymous uuids), timestamps and game facts only. Changing it is a privacy decision.
const ALLOWED: Record<string, string[]> = {
  players: ["player_id", "created_at", "onboarded_at"],
  rooms: ["room_id", "host_id", "league_id", "status", "ruleset", "created_at"],
  games: ["game_id", "room_id", "host_id", "league_id", "status", "players", "ruleset", "created_at", "finished_at"],
  game_results: ["game_id", "player_id", "league_id", "position", "points", "was_shithead", "finished_at"],
  leagues: ["league_id", "admin_id", "visibility", "members", "created_at"],
};

const sql = readFileSync(
  path.resolve(__dirname, "../../../supabase/migrations/0010_analytics_views.sql"),
  "utf8",
);
const code = sql.replace(/--[^\n]*/g, "");

function views(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const m of code.matchAll(/create\s+or\s+replace\s+view\s+analytics\.(\w+)\s*\(([^)]*)\)\s*as/gi)) {
    out[m[1]] = m[2].split(",").map((c) => c.trim());
  }
  return out;
}

describe("analytics views (migration 0010)", () => {
  test("exactly the allowed views, each with exactly the allowed columns", () => {
    expect(views()).toEqual(ALLOWED);
  });

  test("every view in the analytics schema declares its columns", () => {
    const declared = [...code.matchAll(/create\s+(?:or\s+replace\s+)?view\s+analytics\.\w+/gi)].length;
    expect(declared).toBe(Object.keys(ALLOWED).length);
  });

  test("never reads a private column", () => {
    for (const banned of [
      /display_name/i,
      /email/i,
      /avatar/i,
      /invite_code/i,
      /\bseed\b/i,
      /\bactions\b/i,
      /\b[a-z]+\.name\b/i,
      /\b[a-z]+\.code\b/i,
      /\bauth\./i,
    ]) {
      expect(code, String(banned)).not.toMatch(banned);
    }
    // Game state is only read for its seat count.
    expect([...code.matchAll(/\.state\b[^\n]*/g)].map((m) => m[0])).toEqual([".state -> 'seats'), 0),"]);
  });

  test("the reader only gets select on the analytics schema and is read-only", () => {
    const grants = [...code.matchAll(/^grant[^\n]*/gim)].map((m) => m[0]);
    expect(grants.every((g) => /posthog_reader;$/.test(g) && /analytics/.test(g))).toBe(true);
    expect(code).not.toMatch(/grant\s+(insert|update|delete|all\s+(privileges\s+)?on)\b/i);
    expect(code).toMatch(/alter role posthog_reader set default_transaction_read_only = on;/);
    expect(code).not.toMatch(/password/i);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_RAIL_GAMES_PER_VIEWER, MAX_RAIL_VIEWERS_PER_GAME, RAIL_VIEWER_TTL_SECONDS } from "../limits";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0035_league_rail.sql"), "utf8");

describe("rail limits equal migration 0035", () => {
  it("has the caps as the defaults of rail_touch", () => {
    expect(sql).toContain(
      `p_game uuid, p_profile uuid, p_cap integer default ${MAX_RAIL_VIEWERS_PER_GAME}, p_per_viewer integer default ${MAX_RAIL_GAMES_PER_VIEWER}`,
    );
  });
  it("states the caps and the TTL in the header comment", () => {
    expect(sql).toMatch(new RegExp(`MAX_RAIL_VIEWERS_PER_GAME = ${MAX_RAIL_VIEWERS_PER_GAME}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_RAIL_GAMES_PER_VIEWER = ${MAX_RAIL_GAMES_PER_VIEWER}\\b`));
    expect(sql).toMatch(new RegExp(`RAIL_VIEWER_TTL_SECONDS = ${RAIL_VIEWER_TTL_SECONDS}\\b`));
  });
  it("uses the TTL for stale rows and for the count, and nowhere else", () => {
    const ttl = `interval '${RAIL_VIEWER_TTL_SECONDS} seconds'`;
    expect(sql.split(ttl).length - 1).toBe(3); // rail_touch delete, rail_touch count, rail_count
    expect(sql.match(/interval '\d+ seconds'/g)?.every((m) => m === ttl)).toBe(true);
  });
});

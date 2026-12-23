import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_LEAGUE_MEMBERS,
  MAX_LEAGUE_MEMBERSHIPS,
  MAX_LEAGUES_CREATED,
  MAX_PENDING_INVITES_PER_LEAGUE,
} from "../limits";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0026_league_invitations.sql"), "utf8");

describe("league caps in migration 0026", () => {
  it("uses the numbers of limits.ts in the triggers", () => {
    expect(sql).toContain(`where league_id = new.league_id) >= ${MAX_LEAGUE_MEMBERS} then`);
    expect(sql).toContain(`where profile_id = new.profile_id) >= ${MAX_LEAGUE_MEMBERSHIPS} then`);
    expect(sql).toContain(`where admin_id = new.admin_id) >= ${MAX_LEAGUES_CREATED} then`);
  });
  it("states the numbers in the header comment", () => {
    expect(sql).toMatch(new RegExp(`MAX_LEAGUE_MEMBERS = ${MAX_LEAGUE_MEMBERS}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_LEAGUE_MEMBERSHIPS = ${MAX_LEAGUE_MEMBERSHIPS}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_LEAGUES_CREATED = ${MAX_LEAGUES_CREATED}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_PENDING_INVITES_PER_LEAGUE = ${MAX_PENDING_INVITES_PER_LEAGUE}\\b`));
  });
  it("keeps league_invites server-only", () => {
    expect(sql).toContain("alter table public.league_invites enable row level security;");
    expect(sql).toContain("revoke all on table public.league_invites from anon, authenticated;");
    expect(sql).not.toMatch(/create policy/i);
  });
});

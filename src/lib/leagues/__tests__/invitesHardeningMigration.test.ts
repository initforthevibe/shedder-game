import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  INVITE_EXPIRY_DAYS,
  MAX_PENDING_INVITES_HARD_CEILING,
  MAX_PENDING_INVITES_PER_INVITEE,
  MAX_PENDING_PER_INVITER_PER_INVITEE,
} from "../limits";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0028_league_invites_hardening.sql"), "utf8");

describe("migration 0028 (invite hardening)", () => {
  it("uses the numbers of limits.ts in the trigger and the header", () => {
    expect(sql).toContain(`interval '${INVITE_EXPIRY_DAYS} days'`);
    expect(sql).toContain(`and id <> new.id) >= ${MAX_PENDING_INVITES_HARD_CEILING} then`);
    expect(sql).toContain(`and created_at >= cutoff and id <> new.id) >= ${MAX_PENDING_INVITES_PER_INVITEE} then`);
    expect(
      sql.match(new RegExp(`and created_at >= cutoff and id <> new\\.id\\) >= ${MAX_PENDING_PER_INVITER_PER_INVITEE} then`, "g")),
    ).toHaveLength(2);
    for (const [name, value] of [
      ["INVITE_EXPIRY_DAYS", INVITE_EXPIRY_DAYS],
      ["MAX_PENDING_INVITES_PER_INVITEE", MAX_PENDING_INVITES_PER_INVITEE],
      ["MAX_PENDING_INVITES_HARD_CEILING", MAX_PENDING_INVITES_HARD_CEILING],
      ["MAX_PENDING_PER_INVITER_PER_INVITEE", MAX_PENDING_PER_INVITER_PER_INVITEE],
    ] as const) {
      expect(sql).toMatch(new RegExp(`${name} = ${value}\\b`));
    }
  });
  it("adds both columns idempotently with safe defaults", () => {
    expect(sql).toContain("add column if not exists via_email boolean not null default false;");
    expect(sql).toContain("add column if not exists counts_toward_cap boolean not null default true;");
  });
  it("counts only rows that count toward the cap, under the invitee lock", () => {
    expect(sql).toContain("new.counts_toward_cap and (select count(*)");
    expect(sql).toContain("status = 'pending' and counts_toward_cap");
    expect(sql).toContain("pg_advisory_xact_lock(hashtextextended('league_invites_invitee:' || new.invitee_id::text, 0))");
  });
  it("keeps the by-id pair count blind to email rows", () => {
    expect(sql).toContain("and not via_email and created_at >= cutoff");
  });
  it("keeps the function locked down and the trigger name", () => {
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("revoke all on function public.league_invite_invitee_cap() from public, anon, authenticated;");
    expect(sql).toContain("create trigger league_invites_invitee_cap");
    expect(sql).toContain("'too many pending invitations'");
  });
});

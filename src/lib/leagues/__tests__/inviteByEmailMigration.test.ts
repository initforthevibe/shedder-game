import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_PENDING_INVITES_PER_INVITEE } from "../limits";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0027_invite_by_email.sql"), "utf8");

describe("migration 0027 (invite by email)", () => {
  it("uses the pending-per-invitee cap of limits.ts in the trigger and the header", () => {
    expect(sql).toContain(`and id <> new.id) >= ${MAX_PENDING_INVITES_PER_INVITEE} then`);
    expect(sql).toMatch(new RegExp(`MAX_PENDING_INVITES_PER_INVITEE = ${MAX_PENDING_INVITES_PER_INVITEE}\\b`));
  });
  it("locks per invitee and raises the message the route maps", () => {
    expect(sql).toContain("pg_advisory_xact_lock(hashtextextended('league_invites_invitee:' || new.invitee_id::text, 0))");
    expect(sql).toContain("'too many pending invitations'");
  });
  it("keeps the email lookup service-role only and limited to confirmed accounts", () => {
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = ''");
    expect(sql).toContain("email_confirmed_at is not null");
    expect(sql).toContain("revoke all on function public.profile_id_by_email(text) from public, anon, authenticated;");
    expect(sql).toContain("grant execute on function public.profile_id_by_email(text) to service_role;");
    expect(sql).not.toMatch(/grant execute on function public\.profile_id_by_email\(text\) to (anon|authenticated|public)/);
  });
});

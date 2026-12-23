import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0029_league_invite_marks.sql"), "utf8");

describe("migration 0029 (invite marks)", () => {
  it("creates the table idempotently with the key, the cascades and the self-invite check", () => {
    expect(sql).toContain("create table if not exists public.league_invite_marks (");
    expect(sql).toContain("league_id uuid not null references public.leagues (id) on delete cascade");
    expect(sql).toContain("inviter_id uuid not null references public.profiles (id) on delete cascade");
    expect(sql).toContain("invitee_id uuid not null references public.profiles (id) on delete cascade");
    expect(sql).toContain("primary key (league_id, inviter_id, invitee_id)");
    expect(sql).toContain("check (inviter_id <> invitee_id)");
    expect(sql).toContain(
      "create index if not exists league_invite_marks_inviter_idx on public.league_invite_marks (league_id, inviter_id);",
    );
  });
  it("is server-only: RLS on, no policies, browser roles revoked", () => {
    expect(sql).toContain("alter table public.league_invite_marks enable row level security;");
    expect(sql).toContain("revoke all on table public.league_invite_marks from anon, authenticated;");
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/\bgrant /i);
  });
});

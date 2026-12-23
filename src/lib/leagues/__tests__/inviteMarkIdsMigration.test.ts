import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0030_league_invite_mark_ids.sql"), "utf8");
const load = readFileSync(join(process.cwd(), "src/lib/leagues/invitesLoad.ts"), "utf8");

describe("migration 0030 (invite mark ids)", () => {
  it("adds the surrogate id and its unique index idempotently", () => {
    expect(sql).toContain(
      "alter table public.league_invite_marks add column if not exists id uuid not null default gen_random_uuid();",
    );
    expect(sql).toContain(
      "create unique index if not exists league_invite_marks_id_key on public.league_invite_marks (id);",
    );
  });
  it("backfills marks idempotently and opens nothing to the browser roles", () => {
    expect(sql).toContain("on conflict (league_id, inviter_id, invitee_id) do nothing");
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/\bgrant /i);
  });
});

describe("DEV-587 round 4: only mark ids leave the server to an inviter", () => {
  it("a by-id invite never returns a league_invites row id", () => {
    // The one `inviteId: row.id` left belongs to the by-email path (no mark; the route discards it).
    expect(load.match(/inviteId: row\.id/g)).toHaveLength(1);
    expect(load).toContain('if (viaEmail) return { status: "ok", inviteId: row.id };');
    expect(load).toContain("ensureMark");
  });
  it("the admin and member withdraw look the id up in league_invite_marks", () => {
    expect(load).toMatch(/\.from\("league_invite_marks"\)\s*\.select\("id, inviter_id, invitee_id"\)\s*\.eq\("id", markId\)/);
  });
});

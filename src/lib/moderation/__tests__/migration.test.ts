import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DEDUPE_HOURS, MAX_MESSAGE_TEXT, MAX_NOTE, REPORT_REASONS } from "../rules";

const sql = readFileSync(path.resolve(__dirname, "../../../../supabase/migrations/0032_report_and_block.sql"), "utf8");

describe("migration 0032", () => {
  it("both tables are server-only: RLS on, no policy, browser roles revoked", () => {
    for (const t of ["player_blocks", "player_reports"]) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${t} enable row level security`, "i"));
      expect(sql).toMatch(new RegExp(`revoke all on table public\\.${t} from anon, authenticated`, "i"));
    }
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/^\s*grant /im);
  });
  it("player_blocks: composite key, different players, cascading keys", () => {
    expect(sql).toMatch(/primary key \(blocker_id, blocked_id\)/i);
    expect(sql).toMatch(/check \(blocker_id <> blocked_id\)/i);
    expect(sql).toMatch(/blocker_id uuid not null references public\.profiles \(id\) on delete cascade/i);
    expect(sql).toMatch(/blocked_id uuid not null references public\.profiles \(id\) on delete cascade/i);
  });
  it("player_reports: checks match the TypeScript lists and limits", () => {
    for (const r of REPORT_REASONS) expect(sql).toContain(`'${r}'`);
    expect(sql).toMatch(/kind in \('player', 'chat'\)/);
    expect(sql).toMatch(/status in \('open', 'handled', 'dismissed'\)/);
    expect(sql).toMatch(new RegExp(`char_length\\(note\\) <= ${MAX_NOTE}`));
    expect(sql).toMatch(new RegExp(`char_length\\(message_text\\) <= ${MAX_MESSAGE_TEXT}`));
    expect(sql).toMatch(/reporter_id uuid not null references public\.profiles \(id\) on delete cascade/i);
    expect(sql).toMatch(/reported_id uuid not null references public\.profiles \(id\) on delete cascade/i);
    expect(DEDUPE_HOURS).toBe(24);
  });
  it("is re-runnable and keeps out of analytics and profiles", () => {
    expect((sql.match(/create table/gi) ?? []).length).toBe(2);
    expect((sql.match(/create table if not exists/gi) ?? []).length).toBe(2);
    expect(sql).not.toMatch(/create index(?! if not exists)/i);
    expect(sql).not.toMatch(/analytics\./i);
    expect(sql).not.toMatch(/alter table public\.profiles/i);
  });
});

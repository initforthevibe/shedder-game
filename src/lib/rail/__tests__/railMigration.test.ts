import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sql = readFileSync(join(process.cwd(), "supabase/migrations/0035_league_rail.sql"), "utf8");
const live = sql.split("-- DOWN SCRIPT")[0];
const executable = live.replace(/--.*$/gm, ""); // the SQL without comments

const UUID_RE =
  "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

describe("migration 0035 (league rail): policies", () => {
  it("has exactly two policies, both SELECT-only for authenticated, and NO insert/update/delete/all policy", () => {
    const policies = [...executable.matchAll(/create policy "([^"]+)"\s+on realtime\.messages\s+for (\w+)\s+to (\w+)/g)];
    expect(policies.map((m) => m.slice(1))).toEqual([
      ["league members receive rail view", "select", "authenticated"],
      ["rail chat readers", "select", "authenticated"],
    ]);
    expect(executable).not.toMatch(/for (insert|update|delete|all)\b/i);
  });

  it("anchors the rail topic regexes: exactly room:<uuid>:rail and room:<uuid>:railchat", () => {
    expect(executable).toContain(`'^room:${UUID_RE}:rail$'`);
    expect(executable).toContain(`'^room:${UUID_RE}:railchat$'`);
  });

  it("guards the uuid cast with CASE (AND arms have no evaluation order) and denies by default", () => {
    for (const fn of ["can_rail_room", "can_rail_chat"]) {
      const at = executable.indexOf(`then public.${fn}(split_part(realtime.topic(), ':', 2)::uuid)`);
      expect(at, fn).toBeGreaterThan(0);
      const head = executable.slice(Math.max(0, at - 200), at);
      expect(head).toMatch(/case\s+when realtime\.topic\(\) ~/);
      expect(executable.slice(at, at + 200)).toMatch(/else false\s+end/);
    }
  });

  it("only matches broadcast messages and leaves 0005 / 0017 policies alone", () => {
    expect(executable.match(/extension = 'broadcast'/g)?.length).toBe(2);
    expect(executable).not.toMatch(/drop policy if exists "(room members receive room broadcasts|players receive their own view)"/);
    expect(executable).not.toMatch(/create policy "(room members receive room broadcasts|players receive their own view)"/);
  });

  it("is re-runnable: drops each of its own policies first, creates tables and columns idempotently", () => {
    expect(executable).toContain('drop policy if exists "league members receive rail view" on realtime.messages;');
    expect(executable).toContain('drop policy if exists "rail chat readers" on realtime.messages;');
    expect(executable).toContain("alter table public.rooms add column if not exists rail_enabled boolean not null default true;");
    expect(executable).toContain("create table if not exists public.rail_viewers (");
    expect(executable).not.toMatch(/create function/i); // always create or replace
  });
});

describe("migration 0035 (league rail): server-only table and functions", () => {
  it("keeps rail_viewers server-only: RLS on, no table policy, browser roles revoked", () => {
    expect(executable).toContain("alter table public.rail_viewers enable row level security;");
    expect(executable).toContain("revoke all on table public.rail_viewers from anon, authenticated;");
    expect(executable).not.toMatch(/create policy "[^"]+"\s+on public\./);
    expect(executable).not.toMatch(/grant [^;]* on table/i);
  });

  it("cascades the viewer rows with the game and the profile", () => {
    expect(executable).toContain("game_id uuid not null references public.games (id) on delete cascade");
    expect(executable).toContain("profile_id uuid not null references public.profiles (id) on delete cascade");
    expect(executable).toContain("primary key (game_id, profile_id)");
  });

  it("every security definer function pins search_path to the empty string", () => {
    const defs = [...executable.matchAll(/create or replace function public\.(\w+)\([^]*?\n\$\$;/g)];
    expect(defs.length).toBe(7);
    for (const d of defs) {
      if (/security definer/.test(d[0])) expect(d[0], d[1]).toContain("set search_path = ''");
    }
    // the invoker functions pin it too
    expect(defs.every((d) => d[0].includes("set search_path = ''"))).toBe(true);
  });

  it("revokes every new function from public, anon and authenticated, then grants only what is needed", () => {
    const fns = ["rail_room_ok(uuid)", "rail_access(uuid, uuid, boolean)", "can_rail_room(uuid)", "can_rail_chat(uuid)",
      "rail_touch(uuid, uuid, integer, integer)", "rail_count(uuid[])", "rail_live(uuid)"];
    for (const f of fns) expect(executable).toContain(`revoke all on function public.${f} from public, anon, authenticated;`);
    const grants = [...executable.matchAll(/grant execute on function public\.([^;]+?) to (\w+);/g)].map((m) => `${m[1]} -> ${m[2]}`);
    expect(grants.sort()).toEqual(
      [
        "can_rail_chat(uuid) -> authenticated",
        "can_rail_room(uuid) -> authenticated",
        "rail_access(uuid, uuid, boolean) -> service_role",
        "rail_count(uuid[]) -> service_role",
        "rail_live(uuid) -> service_role",
        "rail_room_ok(uuid) -> service_role",
        "rail_touch(uuid, uuid, integer, integer) -> service_role",
      ].sort(),
    );
  });

  it("the functions the browser role may execute take no user id: they read auth.uid() themselves", () => {
    for (const fn of ["can_rail_room", "can_rail_chat"]) {
      expect(executable).toMatch(new RegExp(`function public\\.${fn}\\(p_room uuid\\)`));
    }
    expect(executable).toContain("public.rail_access(p_room, (select auth.uid()), false)");
    expect(executable).toContain("public.rail_access(p_room, (select auth.uid()), true)");
  });
});

describe("migration 0035 (league rail): the rule", () => {
  it("requires a league room, rail on, a game playing, and every seated player a league member", () => {
    expect(executable).toContain("r.league_id is not null");
    expect(executable).toContain("and r.rail_enabled");
    expect(executable).toContain("r.status = 'playing'");
    expect(executable).toMatch(/not exists \(\s*select 1\s*from public\.room_players rp\s*where rp\.room_id = r\.id\s*and not exists \(\s*select 1 from public\.league_members lm/);
  });

  it("gives a seated player no rail view (only chat), and a railer must be a league member", () => {
    expect(executable).toMatch(/then coalesce\(p_chat, false\)/);
    expect(executable).toMatch(/join public\.league_members lm on lm\.league_id = r\.league_id/);
  });

  it("has a down-script that drops every new object", () => {
    const down = sql.split("-- DOWN SCRIPT")[1];
    for (const needle of [
      'drop policy if exists "rail chat readers"',
      'drop policy if exists "league members receive rail view"',
      "drop function if exists public.rail_live(uuid)",
      "drop function if exists public.rail_count(uuid[])",
      "drop function if exists public.rail_touch(uuid, uuid, integer, integer)",
      "drop function if exists public.can_rail_chat(uuid)",
      "drop function if exists public.can_rail_room(uuid)",
      "drop function if exists public.rail_access(uuid, uuid, boolean)",
      "drop function if exists public.rail_room_ok(uuid)",
      "drop table if exists public.rail_viewers",
      "drop column if exists rail_enabled",
    ]) expect(down).toContain(needle);
  });
});

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_PENDING_REQUESTS_PER_LEAGUE,
  MAX_PENDING_REQUESTS_PER_PLAYER,
  MAX_RAIL_OUTSIDERS_PER_GAME,
  REQUEST_EXPIRY_DAYS,
} from "../limits";

const root = process.cwd();
const sql = readFileSync(join(root, "supabase/migrations/0036_league_privacy.sql"), "utf8");

const shadowSql = readFileSync(join(root, "supabase/migrations/0037_league_request_shadow.sql"), "utf8");

describe("migration 0037 (shadow requests) keeps the numbers and the rule", () => {
  it("uses the caps of limits.ts and the expiry", () => {
    expect(shadowSql).toContain(`) >= ${MAX_PENDING_REQUESTS_PER_LEAGUE} then`);
    expect(shadowSql).toContain(`) >= ${MAX_PENDING_REQUESTS_PER_PLAYER} then`);
    expect(shadowSql.match(new RegExp(`interval '${REQUEST_EXPIRY_DAYS} days'`, "g"))).toHaveLength(2);
  });
  it("the league cap ignores shadow rows, the requester cap does not", () => {
    const league = shadowSql.slice(shadowSql.indexOf("where r.league_id = new.league_id"), shadowSql.indexOf("where r.requester_id = new.requester_id"));
    const requester = shadowSql.slice(shadowSql.indexOf("where r.requester_id = new.requester_id"));
    expect(league).toContain("and not r.shadow");
    expect(requester.split("then")[0]).not.toContain("shadow");
  });
  it("adds the column and no policy or grant", () => {
    expect(shadowSql).toContain("add column if not exists shadow boolean not null default false");
    expect(shadowSql).not.toMatch(/create policy|grant select/i);
  });
});

describe("migration 0036 keeps the numbers of limits.ts", () => {
  it("states them in the header", () => {
    expect(sql).toMatch(new RegExp(`MAX_PENDING_REQUESTS_PER_LEAGUE = ${MAX_PENDING_REQUESTS_PER_LEAGUE}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_PENDING_REQUESTS_PER_PLAYER = ${MAX_PENDING_REQUESTS_PER_PLAYER}\\b`));
    expect(sql).toMatch(new RegExp(`REQUEST_EXPIRY_DAYS = ${REQUEST_EXPIRY_DAYS}\\b`));
    expect(sql).toMatch(new RegExp(`MAX_RAIL_OUTSIDERS_PER_GAME = ${MAX_RAIL_OUTSIDERS_PER_GAME}\\b`));
  });
  it("uses them in the triggers and rail_touch", () => {
    expect(sql).toContain(`) >= ${MAX_PENDING_REQUESTS_PER_LEAGUE} then`);
    expect(sql).toContain(`) >= ${MAX_PENDING_REQUESTS_PER_PLAYER} then`);
    expect(sql.match(new RegExp(`interval '${REQUEST_EXPIRY_DAYS} days'`, "g"))).toHaveLength(2);
    expect(sql).toContain(`p_outsider_cap integer default ${MAX_RAIL_OUTSIDERS_PER_GAME}`);
  });
  it("keeps league_join_requests server-only", () => {
    expect(sql).toContain("alter table public.league_join_requests enable row level security;");
    expect(sql).toContain("revoke all on table public.league_join_requests from anon, authenticated;");
    expect(sql).not.toMatch(/create policy/i);
  });
  it("never touches the realtime policies or the can_rail wrappers", () => {
    expect(sql).not.toMatch(/on realtime\.messages/i);
    expect(sql).not.toMatch(/create (or replace )?function public\.can_rail/i);
    expect(sql).not.toMatch(/create (or replace )?function public\.rail_room_ok/i);
  });
  it("grants the replaced and new functions to the service role only", () => {
    for (const fn of ["rail_access(uuid, uuid, boolean)", "rail_touch(uuid, uuid, integer, integer, boolean, integer)", "set_league_level(uuid, text, boolean)"]) {
      expect(sql).toContain(`revoke all on function public.${fn} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${fn} to service_role;`);
    }
  });
  it("hides invite_code from the browser role", () => {
    expect(sql).toContain("revoke select on public.leagues from anon, authenticated;");
    const grant = sql.match(/grant select \(([^)]*)\) on public\.leagues to authenticated;/);
    expect(grant).not.toBeNull();
    expect(grant![1]).not.toContain("invite_code");
    expect(grant![1]).not.toContain("rail_public_at");
  });
});

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "__tests__" || name === "node_modules") continue;
      sourceFiles(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

const files = sourceFiles(join(root, "src")).map((p) => ({ p, text: readFileSync(p, "utf8") }));

describe("static rules of the privacy tiers", () => {
  it("no code compares a league visibility to a literal outside visibility.ts", () => {
    const re = /visibility\s*(===|!==|==|!=)\s*["']/;
    const offenders = files
      .filter((f) => !f.p.endsWith("src/lib/leagues/visibility.ts"))
      .filter((f) => f.p.includes("/api/leagues") || f.p.includes("/api/join-requests") || f.p.endsWith("src/lib/game/leagues.ts") || f.p.includes("src/lib/leagues/"))
      .filter((f) => re.test(f.text))
      .map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it("invite_code is never selected by a browser or cookie-session client", () => {
    const offenders = files
      .filter((f) => /invite_code/.test(f.text))
      .filter((f) => /@\/lib\/supabase\/client|@\/lib\/supabase\/server["']/.test(f.text) && !/createServiceClient/.test(f.text))
      .map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it("no browser-side file reads the leagues table", () => {
    const offenders = files
      .filter((f) => /from\(["']leagues["']\)/.test(f.text))
      .filter((f) => /@\/lib\/supabase\/client/.test(f.text) || /^\s*["']use client["']/m.test(f.text))
      .map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it("no select(*) on leagues anywhere", () => {
    const offenders = files.filter((f) => /from\(["']leagues["']\)\s*\.select\(\s*["']\*["']/.test(f.text)).map((f) => f.p);
    expect(offenders).toEqual([]);
  });

  it("the privacy routes send no ids to analytics", () => {
    const privacy = files.filter((f) => /api\/(leagues|join-requests)|src\/lib\/leagues\/(requestsLoad|settingsLoad|decideRoute)/.test(f.p));
    for (const f of privacy) expect(f.text, f.p).not.toMatch(/track\(|posthog/i);
  });
});

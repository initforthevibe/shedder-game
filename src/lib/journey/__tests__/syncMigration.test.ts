import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");
const SRC = path.join(ROOT, "src");
const sql = readFileSync(path.join(ROOT, "supabase/migrations/0033_journey_progress.sql"), "utf8");

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "__tests__") files(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe("migration 0033 (DEV-595)", () => {
  it("journey_progress is server-only: RLS on, no policy, browser roles revoked, no grant", () => {
    expect(sql).toMatch(/alter table public\.journey_progress enable row level security/i);
    expect(sql).toMatch(/revoke all on table public\.journey_progress from anon, authenticated/i);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/^\s*grant /im);
  });
  it("one row per player and level, ranges as the spec says, cascading key", () => {
    expect(sql).toMatch(/primary key \(profile_id, level\)/i);
    expect(sql).toMatch(/profile_id uuid not null references public\.profiles \(id\) on delete cascade/i);
    expect(sql).toMatch(/level smallint not null check \(level between 1 and 10\)/i);
    expect(sql).toMatch(/star smallint not null check \(star between 0 and 3\)/i);
    expect(sql).toMatch(/updated_at timestamptz not null/i);
    expect(sql).toMatch(/first_won_at timestamptz not null/i);
  });
  it("a trigger keeps the best star and the first-win time whatever a writer sends", () => {
    expect(sql).toMatch(/new\.star <= old\.star/);
    expect(sql).toMatch(/return old;/);
    expect(sql).toMatch(/new\.first_won_at := old\.first_won_at/);
    expect(sql).toMatch(/before update on public\.journey_progress/i);
  });
  it("is re-runnable and adds nothing to profiles or analytics", () => {
    expect((sql.match(/create table/gi) ?? []).length).toBe(1);
    expect((sql.match(/create table if not exists/gi) ?? []).length).toBe(1);
    expect(sql).toMatch(/drop trigger if exists journey_progress_keep_best/i);
    expect(sql).not.toMatch(/alter table public\.profiles/i);
    expect(sql).not.toMatch(/analytics\./i);
  });
});

describe("journey progress stays on the server", () => {
  const all = files(SRC);
  const JOURNEY_SERVER = [
    path.join(SRC, "lib/journey/progressData.ts"),
    path.join(SRC, "app/api/journey/progress/route.ts"),
  ];

  it("only the server data module touches the table", () => {
    const users = all.filter((f) => /journey_progress/.test(readFileSync(f, "utf8")));
    expect(users.sort()).toEqual([JOURNEY_SERVER[0]]);
  });

  it("the route uses the service client after the auth check, has no id parameter and never logs rows", () => {
    const route = readFileSync(JOURNEY_SERVER[1], "utf8");
    expect(route).toMatch(/requireUser\(\)/);
    expect(route).toMatch(/createServiceClient\(\)/);
    expect(route).toMatch(/requestIsSameOrigin/);
    expect(route).toMatch(/private, no-store/);
    expect(route).not.toMatch(/params|searchParams|console\./);
    expect(route).toMatch(/journey-push:\$\{user\.id\}`, 30, 600/);
  });

  it("the data module logs only a fixed string and an error code", () => {
    const text = readFileSync(JOURNEY_SERVER[0], "utf8");
    for (const call of text.match(/console\.\w+\([^;]*;/g) ?? []) {
      expect(call).toMatch(/^console\.error\("[^"$`]*", \{ code: \w+\.(error\.)?code \}\);$/);
    }
  });

  it("the player card and the profile never carry stars, levels or journey data", () => {
    for (const rel of ["lib/achievements/playerCard.ts", "lib/follows/types.ts"]) {
      expect(readFileSync(path.join(SRC, rel), "utf8"), rel).not.toMatch(/journey/i);
    }
    const follows = readFileSync(path.join(SRC, "lib/follows/load.ts"), "utf8");
    expect(follows).not.toMatch(/journey/i);
  });

  it("no browser component or the analytics catalogue knows the table or the sync route payload", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).not.toMatch(/journey_progress|pushProgress/);
    const analyticsMigration = readFileSync(path.join(ROOT, "supabase/migrations/0010_analytics_views.sql"), "utf8");
    expect(analyticsMigration).not.toMatch(/journey_progress/);
  });
});

describe("migration 0039 (DEV-822: eleven levels)", () => {
  const sql039 = readFileSync(path.join(ROOT, "supabase/migrations/0039_journey_eleven_levels.sql"), "utf8");
  it("drops the old range check and adds 1 to 11, so it is re-runnable", () => {
    expect(sql039).toMatch(/drop constraint if exists journey_progress_level_check/i);
    expect(sql039).toMatch(/add constraint journey_progress_level_check check \(level between 1 and 11\)/i);
  });
  it("touches nothing else (no policy, grant or other table)", () => {
    expect(sql039).not.toMatch(/create policy|^\s*grant /im);
    expect(sql039.match(/alter table/gi)).toHaveLength(2);
  });
});

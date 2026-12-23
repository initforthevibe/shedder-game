import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../../../..");
const SRC = path.join(ROOT, "src");
const sql = readFileSync(path.join(ROOT, "supabase/migrations/0045_journey_power_ups.sql"), "utf8");

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "__tests__") files(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe("migration 0045 (DEV-1165: spent power-ups)", () => {
  it("journey_power_ups_spent is server-only: RLS on, no policy, browser roles revoked, no grant", () => {
    expect(sql).toMatch(/create table if not exists public\.journey_power_ups_spent/i);
    expect(sql).toMatch(/alter table public\.journey_power_ups_spent enable row level security/i);
    expect(sql).toMatch(/revoke all on table public\.journey_power_ups_spent from anon, authenticated/i);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/^\s*grant /im);
  });

  it("one row per player, cascading key, three non-negative smallint counts defaulting to 0", () => {
    expect(sql).toMatch(/profile_id uuid primary key references public\.profiles \(id\) on delete cascade/i);
    for (const column of ["blockers", "draws", "start_jokers"]) {
      expect(sql).toMatch(new RegExp(`${column} smallint not null default 0 check \\(${column} >= 0\\)`, "i"));
    }
    expect(sql).toMatch(/updated_at timestamptz not null default now\(\)/i);
  });

  it("is re-runnable and adds nothing to profiles or analytics", () => {
    expect((sql.match(/create table/gi) ?? []).length).toBe(1);
    expect((sql.match(/create table if not exists/gi) ?? []).length).toBe(1);
    expect(sql).not.toMatch(/alter table public\.profiles/i);
    expect(sql).not.toMatch(/analytics\./i);
  });
});

describe("spent power-ups stay on the server", () => {
  const all = files(SRC);
  const route = path.join(SRC, "app/api/journey/power-ups/route.ts");

  it("only the route's data module touches the table", () => {
    const users = all.filter((f) => /journey_power_ups_spent/.test(readFileSync(f, "utf8")));
    expect(users.map((f) => path.relative(SRC, f)).sort()).toEqual(["lib/journey/powerUpsData.ts"]);
  });

  it("the route checks origin first, then the session, uses the service client, has no id parameter and never logs", () => {
    const text = readFileSync(route, "utf8");
    expect(text).toMatch(/requireUser\(\)/);
    expect(text).toMatch(/createServiceClient\(\)/);
    expect(text).toMatch(/requestIsSameOrigin/);
    expect(text).toMatch(/private, no-store/);
    expect(text).not.toMatch(/params|searchParams|console\./);
    expect(text).toMatch(/journey-power-ups-push:\$\{user\.id\}`, 30, 600/);
    expect(text).toMatch(/journey-power-ups-pull:\$\{user\.id\}`, 60, 600/);
    expect(text.indexOf("requestIsSameOrigin(request)")).toBeLessThan(text.indexOf("requireUser()", text.indexOf("export async function POST")));
  });

  it("the data module logs only a fixed string and an error code", () => {
    const text = readFileSync(path.join(SRC, "lib/journey/powerUpsData.ts"), "utf8");
    for (const call of text.match(/console\.\w+\([^;]*;/g) ?? []) {
      expect(call).toMatch(/^console\.error\("[^"$`]*", \{ code: \w+\.(error\.)?code \}\);$/);
    }
  });

  it("the analytics catalogue knows nothing about spent power-ups", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).not.toMatch(/power_ups_spent|powerUpsSpent|spentPowerUps/);
  });
});

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadSeenScenes, saveSeenScenes } from "../scenesData";
import {
  MAX_SCENES_PER_REQUEST,
  mergeSeenScenes,
  parseScenesPush,
  parseSeenScenes,
  reconcileScenes,
  sameSeenScenes,
  serializeSeenScenes,
} from "../scenesSeen";
import { pullScenes, pushScenes } from "../scenesSync";

const ROOT = path.resolve(__dirname, "../../../..");
const SRC = path.join(ROOT, "src");

describe("seen scenes: parse, serialize, merge", () => {
  it("parseSeenScenes never throws and drops garbage and unknown ids", () => {
    expect([...parseSeenScenes(null)]).toEqual([]);
    expect([...parseSeenScenes("not json")]).toEqual([]);
    expect([...parseSeenScenes(42)]).toEqual([]);
    expect([...parseSeenScenes('{"v":1,"seen":["prologue","nope",7,"grandma-intro","prologue"]}')].sort()).toEqual(["grandma-intro", "prologue"]);
    expect([...parseSeenScenes(["prologue", "__proto__", "toString"])]).toEqual(["prologue"]);
  });
  it("round-trips in story order", () => {
    const text = serializeSeenScenes(new Set(["grandma-intro", "prologue"]));
    expect(JSON.parse(text)).toEqual({ v: 1, seen: ["prologue", "grandma-intro"] });
    expect([...parseSeenScenes(text)]).toEqual(["prologue", "grandma-intro"]);
  });
  it("merges by union and does not change its inputs", () => {
    const a = new Set(["prologue"]);
    const b = new Set(["grandma-intro"]);
    expect([...mergeSeenScenes(a, b)]).toEqual(["prologue", "grandma-intro"]);
    expect([...a]).toEqual(["prologue"]);
    expect([...mergeSeenScenes(new Set(), new Set())]).toEqual([]);
    expect(sameSeenScenes(new Set(["prologue"]), new Set(["prologue"]))).toBe(true);
    expect(sameSeenScenes(new Set(["prologue"]), new Set())).toBe(false);
  });
  it("reconcile says who must be told", () => {
    expect(reconcileScenes(new Set(["prologue"]), new Set())).toMatchObject({ writeLocal: false, pushServer: true });
    expect(reconcileScenes(new Set(), new Set(["prologue"]))).toMatchObject({ writeLocal: true, pushServer: false });
    expect(reconcileScenes(new Set(["prologue"]), new Set(["prologue"]))).toMatchObject({ writeLocal: false, pushServer: false });
    expect(reconcileScenes(new Set(["prologue"]), new Set(["grandma-intro"]))).toMatchObject({ writeLocal: true, pushServer: true });
  });
});

describe("parseScenesPush (the route's body check)", () => {
  it("accepts known ids, in story order, without duplicates", () => {
    expect(parseScenesPush({ seen: ["grandma-intro", "prologue", "prologue"] })).toEqual(["prologue", "grandma-intro"]);
    expect(parseScenesPush({ seen: [] })).toEqual([]);
  });
  it("drops well-formed ids that are not a known scene, so a newer client does not break an older server", () => {
    expect(parseScenesPush({ seen: ["prologue", "ace-glitter"] })).toEqual(["prologue"]);
  });
  it("refuses a body of the wrong shape", () => {
    for (const bad of [null, undefined, "x", 1, [], {}, { seen: "prologue" }, { seen: [1] }, { seen: [""] }, { seen: ["a".repeat(65)] }, { seen: [null] }]) {
      expect(parseScenesPush(bad)).toBeNull();
    }
    expect(parseScenesPush({ seen: Array.from({ length: MAX_SCENES_PER_REQUEST + 1 }, () => "prologue") })).toBeNull();
  });
});

type Row = { scene_id: unknown };
function fakeDb(rows: Row[], opts: { failSelect?: boolean; failUpsert?: boolean } = {}) {
  const upserts: { rows: Record<string, unknown>[]; options: unknown }[] = [];
  const db = {
    from: (table: string) => {
      expect(table).toBe("journey_scenes_seen");
      return {
        select: (cols: string) => {
          expect(cols).toBe("scene_id");
          return {
            eq: (col: string, id: string) => {
              expect(col).toBe("profile_id");
              expect(id).toBe("me");
              return { limit: async () => (opts.failSelect ? { data: null, error: { code: "X" } } : { data: rows, error: null }) };
            },
          };
        },
        upsert: async (payload: Record<string, unknown>[], options: unknown) => {
          upserts.push({ rows: payload, options });
          return { error: opts.failUpsert ? { code: "Y" } : null };
        },
      };
    },
  } as unknown as SupabaseClient;
  return { db, upserts };
}

describe("loadSeenScenes / saveSeenScenes", () => {
  afterEach(() => vi.restoreAllMocks());
  it("loads known ids in story order and ignores anything else", async () => {
    const { db } = fakeDb([{ scene_id: "grandma-intro" }, { scene_id: "old-scene" }, { scene_id: 3 }, { scene_id: "prologue" }]);
    expect(await loadSeenScenes(db, "me")).toEqual(["prologue", "grandma-intro"]);
  });
  it("a failed query is null and logs only a fixed string and a code", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await loadSeenScenes(fakeDb([], { failSelect: true }).db, "me")).toBeNull();
    expect(spy).toHaveBeenCalledWith("journey: scenes load failed", { code: "X" });
  });
  it("saves one row per scene for the caller only and never rewrites an existing row", async () => {
    const { db, upserts } = fakeDb([]);
    expect(await saveSeenScenes(db, "me", ["prologue", "grandma-intro"])).toBe(true);
    expect(upserts[0].rows).toEqual([
      { profile_id: "me", scene_id: "prologue" },
      { profile_id: "me", scene_id: "grandma-intro" },
    ]);
    expect(upserts[0].options).toEqual({ onConflict: "profile_id,scene_id", ignoreDuplicates: true });
  });
  it("saving nothing touches nothing; a failed save is false", async () => {
    const { db, upserts } = fakeDb([]);
    expect(await saveSeenScenes(db, "me", [])).toBe(true);
    expect(upserts).toHaveLength(0);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await saveSeenScenes(fakeDb([], { failUpsert: true }).db, "me", ["prologue"])).toBe(false);
  });
});

describe("pullScenes / pushScenes (browser side)", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("returns the account's set, or null on any failure, and never throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ seen: ["prologue", "zzz"] }), { status: 200 })));
    expect([...(await pullScenes())!]).toEqual(["prologue"]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    expect(await pullScenes()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    expect(await pullScenes()).toBeNull();
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await pullScenes()).toBeNull();
    expect(await pushScenes(new Set(["prologue"]))).toBeNull();
  });
  it("posts the whole set as { seen }", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ seen: ["prologue"] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await pushScenes(new Set(["prologue"]));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/journey/scenes");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ seen: ["prologue"] });
  });
});

describe("migration 0040 (DEV-825)", () => {
  const sql = readFileSync(path.join(ROOT, "supabase/migrations/0040_journey_scenes_seen.sql"), "utf8");
  it("journey_scenes_seen is server-only: RLS on, no policy, browser roles revoked, no grant", () => {
    expect(sql).toMatch(/alter table public\.journey_scenes_seen enable row level security/i);
    expect(sql).toMatch(/revoke all on table public\.journey_scenes_seen from anon, authenticated/i);
    expect(sql).not.toMatch(/create policy/i);
    expect(sql).not.toMatch(/^\s*grant /im);
  });
  it("one row per player and scene, bounded slug ids, and it cascades from the profile (so account deletion removes it)", () => {
    expect(sql).toMatch(/primary key \(profile_id, scene_id\)/i);
    expect(sql).toMatch(/profile_id uuid not null references public\.profiles \(id\) on delete cascade/i);
    expect(sql).toMatch(/char_length\(scene_id\) between 1 and 64/i);
    expect(sql).toMatch(/seen_at timestamptz not null default now\(\)/i);
  });
  it("is re-runnable and adds nothing to profiles or analytics", () => {
    expect((sql.match(/create table if not exists/gi) ?? []).length).toBe(1);
    expect(sql).not.toMatch(/alter table public\.profiles|analytics\./i);
    const analytics = readFileSync(path.join(ROOT, "supabase/migrations/0010_analytics_views.sql"), "utf8");
    expect(analytics).not.toMatch(/journey_scenes_seen/);
  });
});

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "__tests__") files(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

describe("seen scenes stay on the server", () => {
  it("only the data module touches the table", () => {
    const users = files(SRC).filter((f) => /journey_scenes_seen/.test(readFileSync(f, "utf8")));
    expect(users).toEqual([path.join(SRC, "lib/journey/scenesData.ts")]);
  });
  it("the route uses the service client after the auth check, has no id parameter and never logs", () => {
    const route = readFileSync(path.join(SRC, "app/api/journey/scenes/route.ts"), "utf8");
    expect(route).toMatch(/requireUser\(\)/);
    expect(route).toMatch(/createServiceClient\(\)/);
    expect(route).toMatch(/requestIsSameOrigin/);
    expect(route).toMatch(/private, no-store/);
    expect(route).not.toMatch(/params|searchParams|console\./);
    expect(route).toMatch(/journey-scenes-push:\$\{user\.id\}`, 30, 600/);
    expect(route.indexOf("requestIsSameOrigin(request)")).toBeLessThan(route.indexOf("requireUser()", route.indexOf("export async function POST")));
  });
  it("the data module logs only a fixed string and an error code", () => {
    const text = readFileSync(path.join(SRC, "lib/journey/scenesData.ts"), "utf8");
    for (const call of text.match(/console\.\w+\([^;]*;/g) ?? []) {
      expect(call).toMatch(/^console\.error\("[^"$`]*", \{ code: res\.error\.code \}\);$/);
    }
  });
  it("the analytics event carries a scene id, an outcome and a line, nothing else", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).toMatch(/journey_scene: \{ id: string; outcome: "finished" \| "skipped"; line\?: number \};/);
    const app = readFileSync(path.join(SRC, "components/journey/JourneyApp.tsx"), "utf8");
    for (const call of app.match(/track\("journey_scene"[^;]*;/g) ?? []) expect(call).not.toMatch(/profile|email|name|user/i);
  });
});

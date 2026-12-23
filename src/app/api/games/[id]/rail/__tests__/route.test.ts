import { beforeEach, describe, expect, it, vi } from "vitest";
import { advancedConfig, createGame } from "@/engine";

const ME = "11111111-1111-4111-8111-111111111111";
const GAME = "22222222-2222-4222-8222-222222222222";
const ROOM = "33333333-3333-4333-8333-333333333333";

const world = vi.hoisted(() => ({
  user: null as { id: string } | null,
  game: null as null | Record<string, unknown>,
  access: true,
  touch: { outcome: "new", watchers: 1 } as { outcome: string; watchers: number },
  limited: false,
  member: true,
  seats: [] as unknown[],
  roomPlayersCalls: 0,
}));

vi.mock("@/lib/game/api", () => ({
  requireUser: async () => world.user,
  rateLimit: async () => !world.limited,
  jsonError: (status: number, error: string) => Response.json({ error }, { status }),
  createServiceClient: () => ({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      q.select = () => q;
      q.eq = () => q;
      q.delete = () => q;
      if (table === "room_players") {
        q.in = () => q;
        q.order = async () => {
          world.roomPlayersCalls += 1;
          return { data: world.seats, error: null };
        };
      }
      q.maybeSingle = async () => ({
        data:
          table === "games" ? world.game
          : table === "rooms" ? { league_id: "44444444-4444-4444-8444-444444444444" }
          : table === "league_members" ? (world.member ? { profile_id: ME } : null)
          : null,
        error: null,
      });
      return q;
    },
    rpc: async (fn: string) => {
      if (fn === "rail_access") return { data: world.access, error: null };
      if (fn === "rail_touch") return { data: [world.touch], error: null };
      return { data: null, error: { message: "unexpected" } };
    },
  }),
}));

import { GET } from "../route";

const req = () => new Request(`https://www.shithead.eu/api/games/${GAME}/rail`, { headers: { host: "www.shithead.eu" } });
const ctx = (id = GAME) => ({ params: Promise.resolve({ id }) });

beforeEach(() => {
  const state = createGame({ seed: "route", playerIds: ["a", "b"], config: advancedConfig(1), now: 1 });
  world.user = { id: ME };
  world.game = { id: GAME, room_id: ROOM, status: "playing", version: 3, state };
  world.access = true;
  world.touch = { outcome: "new", watchers: 1 };
  world.limited = false;
  world.member = true;
  world.seats = [
    { room_id: ROOM, seat: 0, profile: { id: "p1", display_name: "Ann", avatar: "frog", avatar_upload_status: null, avatar_upload_token: null } },
    { room_id: ROOM, seat: 1, profile: { id: "p2", display_name: "Bo", avatar: "dove", avatar_upload_status: null, avatar_upload_token: null } },
  ];
  world.roomPlayersCalls = 0;
});

describe("GET /api/games/[id]/rail", () => {
  it("200 carries roomId, watchers and a view with no hand, no legal and no youSeat", async () => {
    const res = await GET(req(), ctx());
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.roomId).toBe(ROOM);
    expect(body.gameId).toBe(GAME);
    expect(body.watchers).toBe(1);
    expect(body.events).toEqual([]);
    expect(Object.keys(body).sort()).toEqual(["events", "gameId", "players", "roomId", "serverNow", "version", "view", "watchers"]);
    expect(body.players).toEqual([
      { profileId: "p1", name: "Ann", avatar: "frog" },
      { profileId: "p2", name: "Bo", avatar: "dove" },
    ]);
    const json = JSON.stringify(body);
    expect(json).not.toContain('"hand"');
    expect(json).not.toContain('"legal"');
    expect(json).not.toContain('"youSeat"');
  });

  it("every refusal before a place is taken is the IDENTICAL 404 (status, body)", async () => {
    const answers: { status: number; text: string }[] = [];
    const grab = async (r: Response) => answers.push({ status: r.status, text: await r.text() });
    world.game = null; // unknown game
    await grab(await GET(req(), ctx()));
    await grab(await GET(req(), ctx("not-a-uuid")));
    world.game = { id: GAME, room_id: ROOM, status: "playing", version: 1 };
    world.access = false; // non-league room, rail off, non-member, stranger seated, seated player
    await grab(await GET(req(), ctx()));
    world.game = { id: GAME, room_id: ROOM, status: "finished", version: 1 };
    world.member = false;
    await grab(await GET(req(), ctx())); // finished, caller not a league member (rooms lookup is empty)
    expect(answers.map((a) => a.status)).toEqual([404, 404, 404, 404]);
    expect(new Set(answers.map((a) => a.text)).size).toBe(1);
  });

  it("players are loaded only after the access check: never for a refusal or the ended answer", async () => {
    world.access = false;
    expect((await GET(req(), ctx())).status).toBe(404);
    expect(world.roomPlayersCalls).toBe(0);
    world.access = true;
    world.game = { id: GAME, room_id: ROOM, status: "finished", version: 1 };
    const ended = await GET(req(), ctx());
    expect(await ended.text()).not.toContain("players");
    expect(world.roomPlayersCalls).toBe(0);
  });

  it("a players load that comes back empty leaves `players` out instead of failing the route", async () => {
    world.seats = [];
    const res = await GET(req(), ctx());
    expect(res.status).toBe(200);
    expect("players" in (await res.json())).toBe(false);
  });

  it("401 signed out; 409 rail_full only after access passed; 429 over the limit", async () => {
    world.user = null;
    expect((await GET(req(), ctx())).status).toBe(401);
    world.user = { id: ME };
    world.touch = { outcome: "full", watchers: 25 };
    const full = await GET(req(), ctx());
    expect(full.status).toBe(409);
    expect(await full.json()).toEqual({ error: "rail_full", code: "rail_full" });
    world.touch = { outcome: "busy", watchers: 25 };
    const busy = await GET(req(), ctx());
    expect(busy.status).toBe(409);
    expect(await busy.json()).toEqual({ error: "rail_busy", code: "rail_busy" });
    world.access = false;
    expect((await GET(req(), ctx())).status).toBe(404); // a non-member never learns it is full
    world.limited = true;
    expect((await GET(req(), ctx())).status).toBe(429);
  });
});

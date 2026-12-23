import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchRailDefault, railHeartbeatDefault } from "../useRailGame";
import { respondToOpenResult } from "@/lib/rail/respond";

// A member who passed the access check can be refused for two different reasons, and the screen must
// say which: the game's rail is full (try again soon) or the viewer already watches two games.

function stubFetch(status: number, body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })));
}

afterEach(() => vi.unstubAllGlobals());

describe("the 409 body carries a fixed code", () => {
  it("rail_full and rail_busy answer { error, code } with the same word, uncached", async () => {
    const full = respondToOpenResult({ kind: "full" });
    const busy = respondToOpenResult({ kind: "busy" });
    expect(full.status).toBe(409);
    expect(busy.status).toBe(409);
    expect(await full.json()).toEqual({ error: "rail_full", code: "rail_full" });
    expect(await busy.json()).toEqual({ error: "rail_busy", code: "rail_busy" });
    expect(full.headers.get("Cache-Control")).toBe("private, no-store");
  });

  it("the uniform 404 and the 429 stay codeless", async () => {
    expect(await respondToOpenResult({ kind: "limited" }).json()).toEqual({ error: "slow down" });
    const notFound = await respondToOpenResult({ kind: "not_found" }).json();
    expect(JSON.stringify(notFound)).not.toContain("rail_");
  });
});

describe("the client shows different copy for full and busy", () => {
  it("the first load maps the code to a failure kind", async () => {
    stubFetch(409, { error: "rail_full", code: "rail_full" });
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "full" });
    stubFetch(409, { error: "rail_busy", code: "rail_busy" });
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "busy" });
  });

  it("a 409 without a readable code (an older server) is a full game", async () => {
    stubFetch(409, undefined);
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "full" });
    stubFetch(409, { error: "rail_busy" }); // no code field: do not guess from prose
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "full" });
  });

  it("the heartbeat reads the code the same way", async () => {
    stubFetch(409, { error: "rail_busy", code: "rail_busy" });
    expect(await railHeartbeatDefault("g1")).toEqual({ kind: "failed", failure: "busy" });
    stubFetch(409, { error: "rail_full", code: "rail_full" });
    expect(await railHeartbeatDefault("g1")).toEqual({ kind: "failed", failure: "full" });
  });

  it("other statuses are unchanged and the body is only read on a 409", async () => {
    stubFetch(404, { code: "rail_busy" });
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "notAllowed" });
    stubFetch(429, { code: "rail_busy" });
    expect(await fetchRailDefault("g1")).toEqual({ kind: "failed", failure: "rateLimited" });
    stubFetch(500, {});
    expect(await fetchRailDefault("g1")).toEqual({ kind: "network" });
  });
});

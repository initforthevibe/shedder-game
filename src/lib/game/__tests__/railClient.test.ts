import { describe, expect, test } from "vitest";
import { RAIL_LEGAL, mergeRailPlayers, parseRailBody, railToGameView } from "../railClient";
import { laterPayload, railPayloadOf, railState, railViewOf } from "../railFixtures";
import { initialRailState, railReduce } from "../railState";
import { railFailureKind, railChatFailureKind, RAIL_CHAT_NOTICE, RAIL_COPY } from "../railErrors";
import { legalActions } from "@/engine";
import { MAX_RAIL_GAMES_PER_VIEWER } from "@/lib/rail/limits";

describe("railToGameView", () => {
  test("a spectator has no seat and no hand anywhere", () => {
    const v = railToGameView(railViewOf(railState()));
    expect(v.youSeat).toBeNull();
    for (const s of v.seats) expect(s.hand).toBeNull();
    expect(v.seats.length).toBe(4);
  });

  test("a hand the server sent by mistake never reaches the table", () => {
    const state = railState();
    const view = railViewOf(state);
    const leaky = { ...view, seats: view.seats.map((s, i) => ({ ...s, hand: state.seats[i].hand })) };
    const out = railToGameView(leaky);
    const json = JSON.stringify(out);
    for (const seat of state.seats) {
      for (const card of seat.hand) {
        // a hand card that is not also public on the pile or a face-up row must not appear
        const publicToo = state.pile.some((c) => c.id === card.id) || state.seats.some((x) => x.faceUp.some((c) => c.id === card.id));
        if (!publicToo) expect(json).not.toContain(card.id);
      }
    }
    for (const s of out.seats) expect(s.hand).toBeNull();
  });

  test("the empty legal set equals what the engine gives a stranger", () => {
    expect(RAIL_LEGAL).toEqual(legalActions(railState(), "someone-not-seated"));
  });
});

describe("parseRailBody", () => {
  test("accepts the frozen payload shape", () => {
    const r = parseRailBody(railPayloadOf(railState()));
    expect(r.kind).toBe("ok");
  });
  test("keeps the room id of a fetch (it names the topic); a push has none", () => {
    const r = parseRailBody(railPayloadOf(railState()));
    expect(r.kind === "ok" && r.payload.roomId).toBe("r1");
    const { roomId: _omit, ...push } = railPayloadOf(railState());
    void _omit;
    const p = parseRailBody(push);
    expect(p.kind === "ok" && p.payload.roomId).toBeUndefined();
  });
  test("players are optional: a payload without them parses, malformed entries are ignored", () => {
    const base = railPayloadOf(railState());
    const none = parseRailBody(base);
    expect(none.kind === "ok" && none.payload.players).toBeUndefined();
    const some = parseRailBody({
      ...base,
      players: [{ profileId: "p1", name: "Ann", avatar: "frog" }, { profileId: 5 }, null, { profileId: "p2", name: "Bo" }],
    });
    expect(some.kind === "ok" && some.payload.players).toEqual([{ profileId: "p1", name: "Ann", avatar: "frog" }]);
    const junk = parseRailBody({ ...base, players: "x" });
    expect(junk.kind === "ok" && junk.payload.players).toBeUndefined();
  });
  test("an ended game", () => {
    expect(parseRailBody({ ended: true })).toEqual({ kind: "ended" });
  });
  test("garbage is invalid, never thrown", () => {
    for (const raw of [null, 5, "x", {}, { gameId: "g" }, { ...railPayloadOf(railState()), view: { seats: [] } }]) {
      expect(parseRailBody(raw)).toEqual({ kind: "invalid" });
    }
  });
});

describe("mergeRailPlayers", () => {
  const page = [{ profile_id: "m1", display_name: "Member", avatar: "dove" }];
  test("without payload players the page list is used unchanged", () => {
    expect(mergeRailPlayers(undefined, page)).toEqual(page);
    expect(mergeRailPlayers([], page)).toEqual(page);
  });
  test("an outsider still gets a name for a seat whose owner hides the league", () => {
    // the page list (outsider: members who show the league) lacks "hidden"; the payload names it
    const merged = mergeRailPlayers(
      [{ profileId: "hidden", name: "Shy", avatar: "frog" }, { profileId: "m1", name: "Member", avatar: "dove" }],
      page,
    );
    expect(merged).toEqual([
      { profile_id: "hidden", display_name: "Shy", avatar: "frog" },
      { profile_id: "m1", display_name: "Member", avatar: "dove" },
    ]);
  });
  test("payload wins over the page for the same player; extra page players are kept", () => {
    const merged = mergeRailPlayers([{ profileId: "m1", name: "New name", avatar: "frog" }], [
      ...page,
      { profile_id: "m2", display_name: "Other", avatar: "punk" },
    ]);
    expect(merged.map((p) => [p.profile_id, p.display_name])).toEqual([["m1", "New name"], ["m2", "Other"]]);
  });
});

describe("rail reducer keeps room and players across a push", () => {
  test("a push carries neither; the fetch's values stay", () => {
    const fetched = { ...railPayloadOf(railState()), players: [{ profileId: "p1", name: "Ann", avatar: "frog" }] };
    const s1 = railReduce(initialRailState, { type: "fetched", gameId: fetched.gameId, result: { kind: "ok", payload: fetched } });
    const { roomId: _r, players: _p, ...push } = laterPayload();
    void _r;
    void _p;
    const s2 = railReduce(s1, { type: "pushed", gameId: fetched.gameId, raw: push });
    expect(s2.payload?.roomId).toBe("r1");
    expect(s2.payload?.players).toEqual(fetched.players);
  });
});

describe("railFailureKind", () => {
  test("maps the frozen statuses to fixed copy", () => {
    expect(railFailureKind(404)).toBe("notAllowed");
    expect(railFailureKind(409)).toBe("full");
    expect(railFailureKind(409, "rail_full")).toBe("full");
    expect(railFailureKind(409, "rail_busy")).toBe("busy");
    expect(railFailureKind(409, "something else")).toBe("full");
    expect(railFailureKind(404, "rail_busy")).toBe("notAllowed"); // the code only matters on a 409
    expect(railFailureKind(429)).toBe("rateLimited");
    expect(railFailureKind(401)).toBe("signedOut");
    expect(railFailureKind(500)).toBe("error");
    expect(RAIL_COPY.busy.title).not.toBe(RAIL_COPY.full.title);
    expect(RAIL_COPY.busy.title).toContain(String(MAX_RAIL_GAMES_PER_VIEWER));
    expect(RAIL_COPY.busy.lede).toMatch(/leave/i);
    expect(RAIL_COPY.full.lede).toMatch(/try again/i);
    for (const k of Object.values(RAIL_COPY)) expect(k.title.length).toBeGreaterThan(0);
  });
});

describe("railReduce", () => {
  const first = railPayloadOf(railState(4), "g1");
  const second = laterPayload("g1");

  test("a fetch shows the table", () => {
    const s = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    expect(s.status).toBe("live");
    expect(s.watchers).toBe(3);
  });

  test("an older answer that lost the race is dropped", () => {
    const a = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: second } });
    const b = railReduce(a, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    expect(b.payload).toBe(second);
  });

  test("an answer for another game is ignored", () => {
    const s = railReduce(initialRailState, { type: "fetched", gameId: "other", result: { kind: "ok", payload: first } });
    expect(s).toBe(initialRailState);
  });

  test("a push with events bumps the batch counter once", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    const push = { ...second, events: [{ type: "BURNED" }] };
    const a = railReduce(live, { type: "pushed", gameId: "g1", raw: push });
    expect(a.events.seq).toBe(1);
    // the same push again is not newer: no second batch
    const b = railReduce(a, { type: "pushed", gameId: "g1", raw: push });
    expect(b.events.seq).toBe(1);
  });

  test("a push for another game of the room is a next-game notice, not a switch", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    const a = railReduce(live, { type: "pushed", gameId: "g1", raw: { ...second, gameId: "g2" } });
    expect(a.nextGameId).toBe("g2");
    expect(a.payload).toBe(live.payload);
  });

  test("a bad push changes nothing (the poll is the authority)", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    expect(railReduce(live, { type: "pushed", gameId: "g1", raw: { nope: 1 } })).toBe(live);
  });

  test("failures: a verdict stops, a hiccup after a view only reconnects", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    expect(railReduce(live, { type: "fetched", gameId: "g1", result: { kind: "failed", failure: "notAllowed" } }).status).toBe("failed");
    expect(railReduce(live, { type: "fetched", gameId: "g1", result: { kind: "network" } }).status).toBe("reconnecting");
    expect(railReduce(live, { type: "fetched", gameId: "g1", result: { kind: "failed", failure: "rateLimited" } }).status).toBe("reconnecting");
    // before any view there is nothing to keep showing
    const failed = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "network" } });
    expect(failed).toMatchObject({ status: "failed", failure: "error" });
    expect(railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "failed", failure: "busy" } })).toMatchObject({ status: "failed", failure: "busy" });
    expect(railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "failed", failure: "full" } })).toMatchObject({ status: "failed", failure: "full" });
  });

  test("recovers from reconnecting on the next good answer", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    const down = railReduce(live, { type: "fetched", gameId: "g1", result: { kind: "network" } });
    const up = railReduce(down, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: second } });
    expect(up.status).toBe("live");
  });

  test("a 404 on a later fetch (the league stopped being public) ends the watch on the not allowed screen", () => {
    const live = railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ok", payload: first } });
    const gone = railReduce(live, { type: "fetched", gameId: "g1", result: { kind: "failed", failure: railFailureKind(404) } });
    expect(gone).toMatchObject({ status: "failed", failure: "notAllowed" });
  });

  test("ended", () => {
    expect(railReduce(initialRailState, { type: "fetched", gameId: "g1", result: { kind: "ended" } }).status).toBe("ended");
  });
});

describe("railChatFailureKind (outsider chat limits and gate)", () => {
  test("maps 429, 403/404 and 401 to fixed copy; a 5xx or a 422 is a hiccup, not a verdict", () => {
    expect(railChatFailureKind(429)).toBe("rateLimited");
    expect(railChatFailureKind(403)).toBe("gated");
    expect(railChatFailureKind(404)).toBe("gated");
    expect(railChatFailureKind(401)).toBe("signedOut");
    expect(railChatFailureKind(500)).toBeNull();
    expect(railChatFailureKind(422)).toBeNull();
    expect(railChatFailureKind(200)).toBeNull();
  });

  test("the copy is fixed text for every refusal", () => {
    for (const text of Object.values(RAIL_CHAT_NOTICE)) expect(text.length).toBeGreaterThan(10);
  });
});

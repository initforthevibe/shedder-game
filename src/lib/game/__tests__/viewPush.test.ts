import { describe, expect, test } from "vitest";
import { basicConfig, createGame } from "@/engine";
import type { GameState } from "@/engine";
import { playerViewBody } from "../playerViews";
import { checkPushedView, isNewerPush, isPushFailure, ownViewFromAction, planUpdate } from "../viewPush";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const GAME = "g1";

function state(): GameState {
  return { ...createGame({ seed: "push", playerIds: [A, B], config: basicConfig(1), now: 1 }), version: 3 };
}
function payload(over: Record<string, unknown> = {}) {
  return { gameId: GAME, version: 3, ...playerViewBody(state(), A, 10), ...over };
}
const expectA = { gameId: GAME, profileId: A };

describe("checkPushedView", () => {
  test("accepts the view built for this player", () => {
    const r = checkPushedView(payload(), expectA);
    expect(r.kind).toBe("ok");
  });

  test("another game in the room is dropped quietly, not refetched", () => {
    expect(checkPushedView(payload({ gameId: "other" }), expectA)).toEqual({ kind: "other-game" });
  });

  test("a view addressed to someone else (seat is not mine) is invalid", () => {
    const forB = { gameId: GAME, version: 3, ...playerViewBody(state(), B, 10) };
    const r = checkPushedView(forB, expectA);
    expect(r).toMatchObject({ kind: "invalid", reason: "not my seat" });
  });

  test("a view that carries another seat's hand is invalid (never shown)", () => {
    const p = payload();
    const s = state();
    (p.view.seats[1] as { hand: unknown }).hand = s.seats[1].hand;
    expect(checkPushedView(p, expectA)).toMatchObject({ kind: "invalid", reason: "carries another hand" });
  });

  test.each([
    ["null", null],
    ["a string", "x"],
    ["no version", payload({ version: undefined })],
    ["version mismatch", payload({ version: 99 })],
    ["no legal", payload({ legal: undefined })],
    ["no serverNow", payload({ serverNow: "now" })],
    ["no seat", payload({ seat: null })],
    ["seat out of range", payload({ seat: 5 })],
    ["no view", payload({ view: null })],
  ])("malformed payload (%s) is invalid", (_name, raw) => {
    expect(checkPushedView(raw, expectA).kind).toBe("invalid");
  });
});

describe("isNewerPush", () => {
  test("nothing shown yet: apply", () => expect(isNewerPush(null, 1)).toBe(true));
  test("newer: apply", () => expect(isNewerPush(3, 4)).toBe(true));
  test("same version (echo of our own move, or a duplicate): skip", () => expect(isNewerPush(3, 3)).toBe(false));
  test("older: skip", () => expect(isNewerPush(3, 2)).toBe(false));
});

describe("planUpdate", () => {
  test("already shown: ignore, push or not", () => {
    expect(planUpdate({ updateVersion: 3, shownVersion: 3, pushLive: true })).toBe("ignore");
    expect(planUpdate({ updateVersion: 2, shownVersion: 3, pushLive: false })).toBe("ignore");
  });
  test("newer with a live private channel: wait for the pushed view", () => {
    expect(planUpdate({ updateVersion: 4, shownVersion: 3, pushLive: true })).toBe("await-view");
    expect(planUpdate({ updateVersion: 4, shownVersion: null, pushLive: true })).toBe("await-view");
  });
  test("newer without a live private channel (failed, not subscribed yet): refetch as before", () => {
    expect(planUpdate({ updateVersion: 4, shownVersion: 3, pushLive: false })).toBe("refetch");
  });
  test("an update without a version cannot be awaited: refetch", () => {
    expect(planUpdate({ updateVersion: undefined, shownVersion: 3, pushLive: true })).toBe("refetch");
  });
});

describe("isPushFailure", () => {
  test("flags the failure statuses only", () => {
    for (const s of ["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]) expect(isPushFailure(s)).toBe(true);
    for (const s of ["SUBSCRIBED", "JOINING"]) expect(isPushFailure(s)).toBe(false);
  });
});

describe("ownViewFromAction (DEV: own view in the /action response)", () => {
  const body = (over: Record<string, unknown> = {}) => ({
    ok: true,
    version: 7,
    events: [],
    view: {
      view: { version: 7, youSeat: 1, seats: [{ playerId: "a", hand: null }, { playerId: "me", hand: [] }] },
      seat: 1,
      legal: {},
      serverNow: 5,
    },
    ...over,
  });
  const expectMe = { gameId: "g", profileId: "me" };
  test("accepts a complete own view", () => {
    const r = ownViewFromAction(body(), expectMe);
    expect(r.kind).toBe("ok");
    if (r.kind === "ok") expect(r.data.version).toBe(7);
  });
  test("is invalid with no view, no version or no profile, so the caller fetches", () => {
    expect(ownViewFromAction({ ok: true, version: 7 }, expectMe).kind).toBe("invalid");
    expect(ownViewFromAction({ ok: true, view: body().view }, expectMe).kind).toBe("invalid");
    expect(ownViewFromAction(body(), { gameId: "g", profileId: null }).kind).toBe("invalid");
    expect(ownViewFromAction(null, expectMe).kind).toBe("invalid");
  });
  test("rejects another player's view or one that carries another hand", () => {
    expect(ownViewFromAction(body(), { gameId: "g", profileId: "someone-else" }).kind).toBe("invalid");
    const leaky = body();
    (leaky.view.view.seats[0] as { hand: unknown }).hand = [{ id: "x" }];
    expect(ownViewFromAction(leaky, expectMe).kind).toBe("invalid");
  });
  test("is invalid when the version does not match the view", () => {
    expect(ownViewFromAction(body({ version: 8 }), expectMe).kind).toBe("invalid");
  });
});

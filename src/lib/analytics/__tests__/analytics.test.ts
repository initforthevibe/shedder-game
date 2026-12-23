import { afterEach, describe, expect, it, vi } from "vitest";
import { EVENT_NAMES } from "../events";
import {
  analyticsConfig,
  finishProps,
  posthogHosts,
  shouldTrackFinish,
} from "../helpers";
import { abortInit, beginInit, captureError, resetSink, setSink, track } from "../track";

afterEach(() => resetSink());

describe("event names", () => {
  it("is exactly the agreed list", () => {
    expect([...EVENT_NAMES].sort()).toEqual(
      [
        "signup_started",
        "signup_finished",
        "welcome_finished",
        "room_created",
        "room_joined",
        "game_started",
        "game_finished",
        "practice_started",
        "league_created",
        "league_request_sent",
        "league_level_changed",
        "invite_shared",
        "journey_started",
        "journey_resumed",
        "journey_trick_used",
        "journey_quit",
        "journey_retry",
        "journey_won",
        "journey_passed",
        "journey_lost",
        "journey_scene",
        "table_skin_changed",
        "journey_video",
        "rail_started",
        "rail_chat_sent",
        "account_deleted",
        "live_move_timing",
      ].sort(),
    );
  });
});

describe("analyticsConfig (inert guard)", () => {
  it("is null without a key", () => {
    expect(analyticsConfig({ key: undefined, host: undefined })).toBeNull();
    expect(analyticsConfig({ key: "", host: "https://eu.i.posthog.com" })).toBeNull();
    expect(analyticsConfig({ key: "   ", host: undefined })).toBeNull();
  });
  it("returns the key and the EU default host when only a key is set", () => {
    expect(analyticsConfig({ key: "phc_x", host: undefined })).toEqual({
      key: "phc_x",
      host: "https://eu.i.posthog.com",
    });
  });
  it("keeps a given host", () => {
    expect(analyticsConfig({ key: "phc_x", host: "https://us.i.posthog.com" })?.host).toBe(
      "https://us.i.posthog.com",
    );
  });
});

describe("posthogHosts", () => {
  it("derives ingest, assets and ui hosts for EU", () => {
    expect(posthogHosts("https://eu.i.posthog.com")).toEqual({
      ingest: "https://eu.i.posthog.com",
      assets: "https://eu-assets.i.posthog.com",
      ui: "https://eu.posthog.com",
    });
  });
  it("derives them for US and tolerates a trailing slash", () => {
    expect(posthogHosts("https://us.i.posthog.com/")).toEqual({
      ingest: "https://us.i.posthog.com",
      assets: "https://us-assets.i.posthog.com",
      ui: "https://us.posthog.com",
    });
  });
  it("falls back to EU for anything unrecognised", () => {
    expect(posthogHosts(undefined).ingest).toBe("https://eu.i.posthog.com");
    expect(posthogHosts("/ingest").ingest).toBe("https://eu.i.posthog.com");
  });
});

describe("track", () => {
  it("is a no-op without a sink", () => {
    expect(() => track("signup_started")).not.toThrow();
    expect(() => captureError(new Error("x"))).not.toThrow();
  });
  it("forwards name and props to the sink", () => {
    const capture = vi.fn();
    setSink({ capture, captureException: vi.fn() });
    track("room_created", { ruleset: "sa", turn_seconds: 60, league: false });
    track("signup_started");
    expect(capture).toHaveBeenNthCalledWith(1, "room_created", { ruleset: "sa", turn_seconds: 60, league: false });
    expect(capture).toHaveBeenNthCalledWith(2, "signup_started", undefined);
  });
  it("never lets a failing sink break the caller", () => {
    setSink({
      capture: () => {
        throw new Error("boom");
      },
      captureException: () => {
        throw new Error("boom");
      },
    });
    expect(() => track("signup_started")).not.toThrow();
    expect(() => captureError(new Error("x"))).not.toThrow();
  });
  it("forwards errors to captureException", () => {
    const captureException = vi.fn();
    setSink({ capture: vi.fn(), captureException });
    const err = new Error("x");
    captureError(err);
    expect(captureException).toHaveBeenCalledWith(err);
  });
});

describe("early events (init pending)", () => {
  it("buffers while init is pending and flushes in order when the sink is set", () => {
    beginInit();
    track("signup_started");
    track("room_joined", { via: "code" });
    const capture = vi.fn();
    setSink({ capture, captureException: vi.fn() });
    expect(capture.mock.calls).toEqual([
      ["signup_started", undefined],
      ["room_joined", { via: "code" }],
    ]);
    track("signup_finished");
    expect(capture).toHaveBeenCalledTimes(3);
  });
  it("keeps at most 20, the oldest", () => {
    beginInit();
    for (let i = 0; i < 25; i++) track("room_joined", { via: i < 20 ? "code" : "link" });
    const capture = vi.fn();
    setSink({ capture, captureException: vi.fn() });
    expect(capture).toHaveBeenCalledTimes(20);
    expect(capture.mock.calls.every((c) => (c[1] as { via: string }).via === "code")).toBe(true);
  });
  it("drops events when no key means init never began", () => {
    track("signup_started");
    const capture = vi.fn();
    setSink({ capture, captureException: vi.fn() });
    expect(capture).not.toHaveBeenCalled();
  });
  it("discards the buffer when init is aborted", () => {
    beginInit();
    track("signup_started");
    abortInit();
    const capture = vi.fn();
    setSink({ capture, captureException: vi.fn() });
    expect(capture).not.toHaveBeenCalled();
    track("signup_started");
    expect(capture).toHaveBeenCalledTimes(1);
  });
  it("a failing sink during flush does not break the caller", () => {
    beginInit();
    track("signup_started");
    expect(() =>
      setSink({
        capture: () => {
          throw new Error("boom");
        },
        captureException: vi.fn(),
      }),
    ).not.toThrow();
  });
});

describe("shouldTrackFinish", () => {
  it("fires only on a seen change into finished", () => {
    expect(shouldTrackFinish("turn", "finished")).toBe(true);
    expect(shouldTrackFinish("swap", "finished")).toBe(true);
    expect(shouldTrackFinish("slapWindow", "finished")).toBe(true);
  });
  it("does not fire on first sight of a finished game (reload)", () => {
    expect(shouldTrackFinish(null, "finished")).toBe(false);
  });
  it("does not fire while finished stays finished or the game is running", () => {
    expect(shouldTrackFinish("finished", "finished")).toBe(false);
    expect(shouldTrackFinish("turn", "turn")).toBe(false);
    expect(shouldTrackFinish("finished", "turn")).toBe(false);
    expect(shouldTrackFinish("turn", null)).toBe(false);
  });
});

describe("finishProps", () => {
  const order = ["a", "b", "c", "d"];
  it("computes position and shithead flag for the viewer", () => {
    expect(finishProps({ finishedOrder: order, myId: "a", mode: "live", ruleset: "basic" })).toEqual({
      players: 4,
      mode: "live",
      ruleset: "basic",
      position: 1,
      was_shithead: false,
      table: "felt",
    });
    expect(finishProps({ finishedOrder: order, myId: "d", mode: "practice", ruleset: "sa" })).toMatchObject({
      position: 4,
      was_shithead: true,
    });
  });
  it("is null for a spectator or an unusable order", () => {
    expect(finishProps({ finishedOrder: order, myId: "zzz", mode: "live", ruleset: "basic" })).toBeNull();
    expect(finishProps({ finishedOrder: ["a"], myId: "a", mode: "live", ruleset: "basic" })).toBeNull();
    expect(finishProps({ finishedOrder: order, myId: "", mode: "live", ruleset: "basic" })).toBeNull();
  });
});

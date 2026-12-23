import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createGame } from "@/engine";
import { ZERO_POWER_UPS } from "@/lib/journey/powerUps";
import { journeyResult } from "@/lib/journey/result";
import { journeyTable } from "@/lib/journey/table";
import { playTrick, type StoryState } from "@/lib/journey/trickPlay";
import { trickGrant, type Trick } from "@/lib/journey/tricks";
import { journeyTracker } from "../journey";
import baseline from "../story-baseline.json";
import { resetSink, setSink } from "../track";

const capture = vi.fn();
beforeEach(() => {
  capture.mockClear();
  setSink({ capture, captureException: vi.fn() });
});
afterEach(resetSink);

function fixture(level: number, equipped: Trick[]) {
  const table = journeyTable(level, 1, () => 0, { equipped })!;
  const state: StoryState = createGame({
    config: table.config,
    playerIds: table.seats.map(s => s.profile_id),
    seed: "analytics",
    powerUps: { 0: trickGrant(equipped) },
  });
  return { table, state };
}

test("a reveal spends Lucky Draw once, including across saves, then an explicit quit includes both Tricks", () => {
  const { table, state } = fixture(7, ["lucky", "peek"]);
  const tracker = journeyTracker(table, {});
  tracker.checkpoint(state);
  tracker.checkpoint(state);
  state.phase = "turn";
  state.activeSeat = 0;
  const draw = playTrick(state, table.equipped!, { kind: "lucky" }, 1);
  if (!("state" in draw)) throw Error("expected valid draw");
  tracker.checkpoint(draw.state);
  const resumed = journeyTracker(table, {}, {
    before: {}, table, deal: { state: draw.state, savedAt: 1, visits: [] },
  });
  resumed.checkpoint(draw.state);
  resumed.checkpoint({ ...draw.state, tricks: { used: ["lucky", "peek"], earned: [] } });
  resumed.quit();
  resumed.quit();
  const context = { level: 7, boss: false, balance: 2, replay: false, loadout: "peek+lucky" };
  expect(capture.mock.calls).toEqual([
    ["journey_started", { ...context, star: 1 }],
    ["journey_trick_used", { ...context, trick: "lucky" }],
    ["journey_resumed", { ...context, stage: "hand" }],
    ["journey_trick_used", { ...context, trick: "peek" }],
    ["journey_quit", { ...context, stage: "hand", used_tricks: "peek+lucky" }],
  ]);
});

test("engine grants count only when spent, including an automatic Joker", () => {
  const { table, state } = fixture(11, ["startJokers", "blockers"]);
  const tracker = journeyTracker(table, {});
  state.powerUps![0].startJokerDealt = false;
  tracker.checkpoint(state);
  expect(capture).toHaveBeenCalledTimes(1);
  state.powerUps![0].startJokerDealt = true;
  tracker.checkpoint(state);
  state.powerUps![0].blockers = 0;
  tracker.checkpoint(state);
  tracker.checkpoint(state);
  expect(capture.mock.calls.slice(1).map(([, p]) => p.trick)).toEqual(["startJokers", "blockers"]);
});

test.each([
  [7, ["you"], "journey_won", 3],
  [7, ["bot-1", "you"], "journey_passed", 2],
  [11, ["you"], "journey_won", 0],
  [11, ["bot-1", "you"], "journey_lost", 0],
] as const)("level %i sends %s once and distinguishes retry from quit", (level, finishedOrder, event, star) => {
  const { table, state } = fixture(level, []);
  const before = { [level]: 1 as const };
  const tracker = journeyTracker(table, before);
  tracker.checkpoint(state);
  const result = journeyResult({ level, star: 1, finishedOrder, players: table.seats.length, before, seen: new Set() })!;
  tracker.finish(result, ZERO_POWER_UPS);
  tracker.finish(result, ZERO_POWER_UPS);
  tracker.retry(result.won);
  tracker.retry(result.won);
  tracker.quit();
  expect(capture.mock.calls.map(([name]) => name)).toEqual(["journey_started", event, "journey_retry"]);
  expect(capture.mock.calls[1][1]).toMatchObject({
    sim_version: baseline.version, sim_games: baseline.games, sim_used_1: 0, sim_used_2: 0,
    star, level, replay: true, boss: level === 11, place: finishedOrder.length, used_tricks: "none", powerUps: 0,
  });
  expect(capture.mock.calls[2][1].after_clear).toBe(result.won);
});

test("preview stays silent", () => {
  const { table, state } = fixture(1, []);
  const tracker = journeyTracker(table, {}, undefined, false);
  tracker.checkpoint(state);
  tracker.quit();
  expect(capture).not.toHaveBeenCalled();
});

test("finish predictions follow canonical Trick order and exclude legacy saves", () => {
  const { table } = fixture(7, ["lucky", "peek"]);
  const result = journeyResult({ level: 7, star: 1, finishedOrder: ["you"], players: table.seats.length, before: {}, seen: new Set() })!;
  journeyTracker(table, {}).finish(result, ZERO_POWER_UPS);
  const [wins, clears, peek, lucky] = baseline.rows["7/peek+lucky"];
  expect(capture.mock.calls[0][1]).toMatchObject({
    loadout: "peek+lucky", sim_version: baseline.version, sim_games: baseline.games,
    sim_wins: wins, sim_clears: clears, sim_used_1: peek, sim_used_2: lucky,
  });
  journeyTracker({ ...table, balanceVersion: undefined }, {}).finish(result, ZERO_POWER_UPS);
  expect(capture.mock.calls[1][1]).not.toHaveProperty("sim_version");
});

import { expect, test } from "vitest";
import { applyAction, createGame, isViolation, viewFor } from "@/engine";
import { buildRoomConfig } from "../config";
import { configInput, configStateOf, DEFAULT_GAME_CONFIG } from "../customRuleset";
import { lobbySummary } from "../lobbySummary";
import { roomConfigFromFields } from "../roomConfigRequest";
import { practiceTrickView, type TrickSeat } from "../visibleTricks";
import { practiceMulligans, practiceTrick, tableGrants } from "../tableTricks";

test("private room settings round trip, default off and reject malformed flags", async () => {
  const db = {} as Parameters<typeof roomConfigFromFields>[0];
  const fields = configInput({ ...DEFAULT_GAME_CONFIG, tableTricks: true });
  const result = await roomConfigFromFields(db, "host", { ...fields });
  if (!result.ok) throw Error(result.error);
  expect(configStateOf(result.config).tableTricks).toBe(true);
  expect(lobbySummary(result.config).houseRules).toContain("Tricks");
  const off = buildRoomConfig(configInput({ ...configStateOf(result.config), tableTricks: false }));
  expect(tableGrants(off, 4)).toBeUndefined();
  expect(tableGrants(buildRoomConfig(configInput(DEFAULT_GAME_CONFIG)), 4)).toBeUndefined();
  expect(await roomConfigFromFields(db, "host", { ...fields, tableTricks: "true" })).toMatchObject({ status: 422 });
});

function table(preset: "basic" | "sa") {
  const config = buildRoomConfig({ preset, tableTricks: true });
  return createGame({ config, playerIds: ["a", "b", "c"], seed: "shared", powerUps: tableGrants(config, 3) });
}

test("a stuck second seat can draw once, leaving the other seats untouched", () => {
  const s = table("basic");
  s.phase = "turn";
  s.activeSeat = 1;
  s.seats[1].hand = [{ rank: "4", suit: "H", id: "four" }];
  s.pile = [{ rank: "9", suit: "S", id: "nine" }];
  expect(viewFor(s, "b").myPowerUps).toEqual({ draws: 1, blockers: 0 });
  expect(isViolation(applyAction(s, { type: "extraDraw", seat: 0 }))).toBe(true);
  const move = practiceTrick(s)!;
  expect(move).toEqual({ type: "extraDraw", seat: 1 });
  const r = applyAction(s, move);
  if (isViolation(r)) throw Error(r.error);
  expect(r.state.seats[1].hand).toHaveLength(2);
  expect(viewFor(r.state, "b").myPowerUps?.draws).toBe(0);
  expect(viewFor(r.state, "a").myPowerUps?.draws).toBe(1);
  expect(isViolation(applyAction(r.state, move))).toBe(true);
  expect(practiceTrick(r.state)).toBeNull();
});

test("only the Joker receiver spends a Blocker and a fresh deal replenishes it", () => {
  const s = table("sa");
  s.phase = "jokerStandoff";
  s.interrupt = { kind: "joker", chain: [0], deadline: 10000 };
  expect(isViolation(applyAction(s, { type: "blockJoker", seat: 2 }))).toBe(true);
  const move = practiceTrick(s)!;
  expect(move).toEqual({ type: "blockJoker", seat: 1 });
  const r = applyAction(s, move);
  if (isViolation(r)) throw Error(r.error);
  expect(r.state.powerUps?.[1].blockers).toBe(0);
  expect(r.state.powerUps?.[2].blockers).toBe(1);
  expect(table("sa").powerUps?.[1].blockers).toBe(1);
});

test("Practice shows the actual bot Mulligan, keeps Blockers private and leaves Story alone", () => {
  const basic = table("basic");
  basic.seats[1].hand[0].rank = "4";
  const s = practiceMulligans(basic);
  const seats: TrickSeat[] = practiceTrickView(viewFor(s, "a"), s, ["lucky", "draws"]).seats;
  expect(seats[1].visibleTricks).toContainEqual({ kind: "mulligan", spent: true });
  const sa = table("sa");
  const bots: TrickSeat[] = practiceTrickView(viewFor(sa, "a"), sa, ["peek", "draws"]).seats;
  expect(bots[1].visibleTricks).toEqual([{ kind: "draws", spent: false }]);
  delete sa.config.tableTricks;
  expect(practiceTrickView(viewFor(sa, "a"), sa, ["peek", "draws"])).toEqual(viewFor(sa, "a"));
});

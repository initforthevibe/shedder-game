import { describe, expect, test, vi } from "vitest";
import { openSyncedDeal, type DealTransport, type RemoteDeal } from "../dealSync";
import { applyAction, createGame, isViolation, legalActions, type Action, type GameState } from "@/engine";
import { createBotPolicy } from "@/lib/game/botLoop";
import { prelockBots } from "@/lib/game/botMove";
import { resumeDeal } from "@/lib/game/practiceRecovery";
import { applyBossEdge } from "../bossEdge";
import { inventoryUsed, journeyGrant, seriesBrought } from "../powerUps";
import { openJourneySave, parseJourneySave, type JourneySave } from "../recovery";
import { createSeries, seriesReducer } from "../series";
import { journeyTable } from "../table";

function save(level = 1, star = 1): JourneySave {
  const table = journeyTable(level, star, () => 0.6, { brought: { blockers: 1, draws: 2, startJokers: 1 } })!;
  const playerIds = table.seats.map(s => s.profile_id);
  const state = createGame({ config: table.config, playerIds, seed: "resume", powerUps: { 0: journeyGrant(table.level, table.star, table.brought) } });
  const dealt = prelockBots(applyBossEdge(state, 1, table.edge), playerIds.slice(1).map((_, i) => i + 1), { difficulty: table.difficulty });
  const snapshot: JourneySave = {
    table,
    before: Object.fromEntries(Array.from({ length: level }, (_, i) => [i + 1, 3])),
    deal: { state: dealt, plan: null, savedAt: 1000, visits: [] },
  };
  if (table.format.kind === "series") {
    snapshot.series = { score: createSeries(playerIds), used: { blockers: 0, draws: 0, startJokers: 0 } };
  }
  return snapshot;
}

const read = (s: JourneySave) => parseJourneySave(JSON.stringify({ v: 1, ...s }));
function move(state: GameState, action: Action) {
  const result = applyAction(state, action);
  if (isViolation(result)) throw new Error(result.error);
  return result.state;
}

describe("Story Mode recovery", () => {
  test.each([[9, 2], [11, 4]])("level %i preserves the previous boss deck across repeated saves", (id, jokers) => {
    const s = save(id);
    expect(s.table.config.jokers).toBe(jokers + 2);
    expect(read(s)!.table.balanceVersion).toBe(2);
    s.table.config = { ...s.table.config, jokers };
    s.deal.state = createGame({ config: s.table.config, playerIds: s.table.seats.map(p => p.profile_id), seed: "old" });
    expect(read(s)).toBeNull();
    delete s.table.balanceVersion;
    const restored = read(read(s)!)!;
    expect(restored.table.config.jokers).toBe(jokers);
    expect(restored.deal.state).toEqual(s.deal.state);
    expect(restored.table.difficulty.forcePickUp).toBe(restored.table.difficulty.luckyFlip);
  });

  test("restores a swap, hidden cards, shuffled seats and the same next turn", () => {
    const s = save();
    const me = s.deal.state.seats[0];
    s.deal.state = move(s.deal.state, { type: "swapCards", seat: 0, handCardId: me.hand[0].id, faceUpCardId: me.faceUp[0].id });
    const recovered = read(s)!;
    expect(recovered.table.seats).toEqual(s.table.seats);
    expect(recovered.deal.state).toEqual(s.deal.state);
    const lock: Action = { type: "lockSwap", seat: 0, at: 1001 };
    const next = move(recovered.deal.state, lock);
    expect(next).toEqual(move(s.deal.state, lock));
    expect(legalActions(next, "you")).toEqual(legalActions(move(s.deal.state, lock), "you"));
  });

  test("freezes an interrupt, pending bot and quick play until the device resumes", () => {
    const s = save(5);
    const state = s.deal.state;
    const bot = state.seats[1];
    const hand = state.seats[0].hand;
    const joker = hand.findIndex(c => c.rank === "JOKER");
    [bot.hand[0], hand[joker]] = [hand[joker], bot.hand[0]];
    state.phase = "jokerStandoff";
    state.interrupt = { kind: "joker", chain: [0], deadline: 2600 };
    s.deal.plan = { action: { type: "counterJoker", seat: 1, cardId: bot.hand[0].id }, due: 1400 };
    const resumed = resumeDeal(read(s)!.deal, 100000);
    expect(resumed.state.interrupt?.deadline).toBe(101600);
    expect(resumed.plan).toEqual({ action: s.deal.plan.action, due: 100400 });
    expect(move(resumed.state, { ...resumed.plan!.action, at: resumed.plan!.due }).interrupt?.kind).toBe("joker");
    expect(state.interrupt.deadline).toBe(2600);
    state.phase = "turn";
    state.activeSeat = 0;
    state.interrupt = null;
    s.deal.plan = null;
    state.steal = { kind: "counterEight", actor: 1, deadline: 1200 };
    expect(resumeDeal(read(s)!.deal, 9000).state.steal?.deadline).toBe(9200);
  });

  test("restores a used free blocker without replenishing it or spending inventory", () => {
    const s = save(5, 1);
    const balance = s.deal.state.powerUps![0];
    expect(balance.blockers).toBe(2);
    balance.blockers--;
    const restored = read(s)!;
    const remaining = restored.deal.state.powerUps![0];
    expect(remaining.blockers).toBe(1);
    expect(inventoryUsed(restored.table.brought, remaining, remaining.startJokerDealt))
      .toEqual({ blockers: 0, draws: 0, startJokers: 0 });
  });

  test("preserves the boss deal, score and shared inventory through the second game", () => {
    const s = save(11, 3);
    const series = s.series!;
    series.score = seriesReducer(series.score, { type: "gameFinished", finishedOrder: ["you", "bot-1"] });
    series.used = { blockers: 0, draws: 1, startJokers: 1 };
    const remaining = seriesBrought(s.table.brought, series.used, 1);
    s.deal.state.powerUps = { 0: { blockers: remaining.blockers, draws: 0, startJokerDealt: false } };
    const restored = read(s)!;
    expect(restored.series).toEqual(series);
    expect(restored.deal.state).toEqual(s.deal.state);
    expect(restored.table.brought).toEqual(s.table.brought);
    expect(restored.series!.score.wins.you).toBe(1);
  });

  test("preserves bot repetition memory through a reload", () => {
    const s = save();
    const state = s.deal.state;
    state.phase = "turn";
    state.activeSeat = 1;
    const bots = createBotPolicy();
    bots.remember(state, bots.choose(state, 1, {})!);
    s.deal.visits = bots.history();
    const restored = read(s)!;
    expect(restored.deal.visits.length).toBe(1);
    expect(createBotPolicy(restored.deal.visits).choose(restored.deal.state, 1, {})).toEqual(bots.choose(state, 1, {}));
  });

  test("does not restore malformed, incomplete or incompatible games", () => {
    expect(parseJourneySave("{")).toBeNull();
    expect(parseJourneySave(JSON.stringify({ ...save(), v: 2 }))).toBeNull();
    const s = save();
    s.deal.state.drawPile.pop();
    expect(read(s)).toBeNull();
    const illegal = save();
    illegal.deal.plan = { action: { type: "blindFlip", seat: 1, holeIndex: 0 }, due: 1800 };
    expect(read(illegal)).toBeNull();
    const broken = save(11, 3);
    delete broken.series;
    expect(read(broken)).toBeNull();
  });

  test("accounts have separate slots and stale tabs cannot revive a quit game", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
      removeItem: (key: string) => map.delete(key),
    };
    const tab = openJourneySave("a", storage);
    expect(tab.write(save())).toBe(true);
    expect(openJourneySave("b", storage).resume).toBeNull();
    const other = openJourneySave("a", storage);
    expect(other.resume?.table.level.id).toBe(1);
    expect(other.write(null)).toBe(true);
    expect(tab.write(save())).toBe(false);
    expect(openJourneySave("a", storage).resume).toBeNull();
    storage.setItem = () => { throw new Error("quota"); };
    expect(other.write(save())).toBe(false);
  });
});

describe("account checkpoints", () => {
  function device() {
    const data = new Map<string, string>();
    return {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    };
  }

  function cloud() {
    let current: RemoteDeal = { revision: null, snapshot: null };
    const api: DealTransport = {
      async read() { return current; },
      async write({ base, revision, snapshot }) {
        if (base !== current.revision) return "conflict";
        current = { revision, snapshot };
        return "saved";
      },
    };
    return api;
  }

  test("migrates a local boss game, transfers it, then rejects the old device after Quit", async () => {
    const api = cloud();
    const phone = device();
    const game = save(11, 3);
    openJourneySave("a", phone).write(game);
    const status = vi.fn();
    const first = openSyncedDeal("a", phone, await api.read(), api, status);
    await vi.waitFor(() => expect(status).toHaveBeenCalledTimes(2));
    const second = openSyncedDeal("a", device(), await api.read(), api, vi.fn());
    expect(second.resume?.deal.state).toEqual(game.deal.state);
    expect(second.resume?.series).toEqual(game.series);
    second.write(null);
    await vi.waitFor(async () => expect((await api.read()).snapshot).toBeNull());
    first.write(game);
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith("conflict"));
    expect(first.write(game)).toBe(false);
    expect(openSyncedDeal("a", phone, await api.read(), api, vi.fn()).resume).toBeNull();
  });

  test("recovers a newer queued hand after the earlier reply was lost", async () => {
    const api = cloud();
    const phone = device();
    const status = vi.fn();
    const broken: DealTransport = {
      ...api, async write(change) {
        await api.write(change);
        throw new Error("reply lost");
      },
    };
    const first = openSyncedDeal("a", phone, await api.read(), broken, status);
    first.write(save(1));
    first.write(save(2));
    await vi.waitFor(() => expect(status).toHaveBeenCalledWith("offline"));
    first.dispose();
    const reopened = openSyncedDeal("a", phone, await api.read(), api, vi.fn());
    expect(reopened.resume?.table.level.id).toBe(2);
    await vi.waitFor(async () => expect(parseJourneySave((await api.read()).snapshot!)?.table.level.id).toBe(2));
  });

  test("an offline clear survives restart and syncs before a hand can be revived", async () => {
    const api = cloud();
    const phone = device();
    const first = openSyncedDeal("a", phone, await api.read(), api, vi.fn());
    first.write(save());
    await vi.waitFor(async () => expect((await api.read()).snapshot).toBeTruthy());
    first.dispose();
    const offline = openSyncedDeal("a", phone, null, { ...api, write: async () => { throw Error(); } }, vi.fn());
    expect(offline.resume).toBeTruthy();
    offline.write(null);
    offline.dispose();
    const reopened = openSyncedDeal("a", phone, await api.read(), api, vi.fn());
    expect(reopened.resume).toBeNull();
    await vi.waitFor(async () => expect((await api.read()).snapshot).toBeNull());
    expect((await api.read()).revision).toBeTruthy();
  });

  test("checks again when a device comes online with the map already open", async () => {
    const api = cloud();
    const status = vi.fn();
    const first = openSyncedDeal("a", device(), null, api, status);
    expect(status).toHaveBeenLastCalledWith("offline");
    await first.refresh();
    expect(status).toHaveBeenLastCalledWith("ready");
    const second = openSyncedDeal("a", device(), await api.read(), api, vi.fn());
    second.write(save());
    await first.refresh();
    expect(status).toHaveBeenLastCalledWith("conflict");
    expect(first.write(save())).toBe(false);
  });

  test("serializes uploads and coalesces moves while the network is busy", async () => {
    const api = cloud();
    const original = api.write;
    const write = vi.spyOn(api, "write").mockImplementation(async change => {
      await Promise.resolve();
      return original(change);
    });
    const first = openSyncedDeal("a", device(), await api.read(), api, vi.fn());
    first.write(save(1));
    first.write(save(2));
    first.write(save(3));
    await vi.waitFor(async () => expect(parseJourneySave((await api.read()).snapshot!)?.table.level.id).toBe(3));
    expect(write).toHaveBeenCalledTimes(2);
  });
});

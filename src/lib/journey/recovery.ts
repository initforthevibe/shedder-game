import { isChallenge, KINDS } from "./tricks";
import type { StoryState } from "./trickPlay";
import { applyAction, buildDeck, isViolation, legalActions, viewFor, type GameState } from "@/engine";
import type { LocalDeal } from "@/lib/game/practiceRecovery";
import { parseSpent, type PowerUpCounts } from "./powerUps";
import { parseProgress, type JourneyProgress } from "./progress";
import { isPlayableTier } from "./roadView";
import { createSeries, seriesReducer, type SeriesState } from "./series";
import { levelById } from "./levels";
import { journeyTableFor, type JourneyTable } from "./table";

/** Series history excludes the current deal, even when showing the break screen. */
export interface JourneySave {
  table: JourneyTable;
  before: JourneyProgress;
  deal: LocalDeal;
  series?: { score: SeriesState; used: PowerUpCounts };
}

function validState(s: GameState, table: JourneyTable): boolean {
  if (JSON.stringify(s.config) !== JSON.stringify(table.config)) return false;
  if (!["swap", "turn", "aceNomination", "jokerStandoff", "slapWindow", "finished"].includes(s.phase)) return false;
  if (s.seats.length !== table.seats.length || s.seats.some((seat, i) => seat.playerId !== table.seats[i].profile_id)) return false;
  if (!Number.isSafeInteger(s.version) || !Number.isSafeInteger(s.rngState) || ![1, -1].includes(s.direction)) return false;
  if (s.phase === "turn" && !s.seats[s.activeSeat]) return false;
  if (!Array.isArray(s.finishedOrder) || new Set(s.finishedOrder).size !== s.finishedOrder.length ||
      s.finishedOrder.some(id => !s.seats.some(seat => seat.playerId === id))) return false;
  if (s.phase === "finished" && s.finishedOrder.length !== s.seats.length) return false;
  if (!Number.isFinite(s.turnDeadline) || (s.interrupt && !Number.isFinite(s.interrupt.deadline)) ||
      (s.steal && !Number.isFinite(s.steal.deadline))) return false;
  if ((s.phase === "aceNomination") !== (s.interrupt?.kind === "nomination") ||
      (s.phase === "jokerStandoff") !== (s.interrupt?.kind === "joker") ||
      (s.phase === "slapWindow") !== (s.interrupt?.kind === "slap")) return false;

  // Every card, including unseen ones, must occur exactly once.
  const deck = new Map(buildDeck(table.config).map(card => [card.id, card]));
  const zones = [s.drawPile, s.pile, s.burned, ...s.seats.flatMap(seat => [seat.hand, seat.faceUp, seat.hole])];
  for (const zone of zones) {
    if (!Array.isArray(zone)) return false;
    for (const card of zone) {
      const expected = deck.get(card.id);
      if (!expected || expected.rank !== card.rank || expected.suit !== card.suit) return false;
      deck.delete(card.id);
    }
  }
  if (deck.size) return false;
  viewFor(s, "you");
  legalActions(s, "you");
  return true;
}

export function parseJourneySave(raw: string): JourneySave | null {
  try {
    const saved = JSON.parse(raw) as JourneySave & { v: number };
    if (saved.v !== 1) return null;
    const { deal, series, table: old } = saved;
    const before = parseProgress(saved.before);
    if (old.equipped !== undefined && !Array.isArray(old.equipped)) return null;
    if (old.balanceVersion !== undefined && old.balanceVersion !== 2) return null;
    const legacy = old.balanceVersion === undefined;
    const level = levelById(old.level.id);
    if (!level) return null;
    // Rebuild the previous deck from known rules. Never trust a saved config or bot policy.
    const jokers = level.id === 9 ? 2 : level.id === 11 ? 4 : undefined;
    const original = legacy && jokers !== undefined
      ? { ...level, base: { ...level.base, jokers }, rulesLine: level.rulesLine.replace(/, \d+ jokers$/, "") }
      : level;
    const table = journeyTableFor(original, old.star, () => 0, {
      equipped: old.equipped, brought: parseSpent(old.brought), youAvatar: old.seats[0].avatar,
    });
    if (!table || !isPlayableTier(table.level.id, table.star, before)) return null;
    if (legacy) {
      delete table.balanceVersion;
      if (level.boss && table.star === 1) {
        // Both dials used the same curve before the rebalance.
        table.difficulty.forcePickUp = table.difficulty.luckyFlip;
        if (level.id === 6) table.difficulty.spendEarlyChance = 0.25;
      }
    }
    if (old.seats.length !== table.seats.length || old.seats.some((seat, i) =>
      seat.profile_id !== table.seats[i].profile_id || typeof seat.avatar !== "string" || typeof seat.display_name !== "string")) return null;
    table.seats = old.seats;
    if (!Number.isFinite(deal.savedAt) || !validState(deal.state, table)) return null;
    if (old.equipped && JSON.stringify(old.equipped) !== JSON.stringify(table.equipped)) return null;
    const info = (deal.state as StoryState).tricks;
    if (info) {
      if (!Array.isArray(info.used) || !info.used.every(k => KINDS.includes(k) && table.equipped?.includes(k)) ||
          new Set(info.used).size !== info.used.length || !Array.isArray(info.earned) || !info.earned.every(isChallenge)) return null;
      if (info.choosing && (!info.used.includes("lucky") || deal.state.phase !== "turn" ||
          deal.state.activeSeat !== 0 || !deal.state.drawPile.length || deal.plan)) return null;
    }
    if (!Array.isArray(deal.visits) || deal.visits.some(([key, n]) => typeof key !== "string" || !Number.isSafeInteger(n))) return null;
    if (deal.plan != null) {
      const { action, due } = deal.plan;
      if (!Number.isFinite(due) || !("seat" in action) || !Number.isInteger(action.seat) ||
          action.seat <= 0 || !table.seats[action.seat]) return null;
      // The engine is pure. Validate the queued move without advancing the saved deal.
      if (isViolation(applyAction(deal.state, { ...action, at: 0 }))) return null;
    }
    if ((table.format.kind === "series") !== Boolean(series)) return null;
    if (!series) return { table, before, deal };
    const ids = table.seats.map(seat => seat.profile_id);
    let score = createSeries(ids);
    for (const order of series.score.games) {
      if (order.length !== ids.length || !ids.every(id => order.includes(id))) return null;
      score = seriesReducer(score, { type: "gameFinished", finishedOrder: order });
      if (score.winner) return null;
    }
    return { table, before, deal, series: { score, used: parseSpent(series.used) } };
  } catch {
    return null;
  }
}

/** One slot per account on this device. A stale tab must not resurrect a cleared game. */
export function openJourneySave(account: string, storage: Pick<Storage, "getItem" | "setItem" | "removeItem">) {
  const key = "shithead.journey.deal." + account;
  let previous = storage.getItem(key);
  const resume = previous ? parseJourneySave(previous) : null;
  function write(save: JourneySave | null): boolean {
    try {
      if (storage.getItem(key) !== previous) return false;
      const next = save && JSON.stringify({ v: 1, ...save });
      if (next === null) storage.removeItem(key);
      else storage.setItem(key, next);
      previous = next;
      return true;
    } catch {
      return false;
    }
  }
  return { resume, write };
}

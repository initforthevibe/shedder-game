import type { PracticeState } from "./visibleTricks";
import { playTrick } from "../journey/trickPlay";
import { powerOf, isViolation, jokerCount, legalActions, type Action, type GameState, type PowerUpGrant, type RuleConfig } from "@/engine";

/** Default engine grants for Practice bots. The human replaces seat zero with a custom pair. */
export function tableGrants(config: RuleConfig, seats: number): Record<number, PowerUpGrant> | undefined {
  if (!config.tableTricks) return undefined;
  const blockers = Number(jokerCount(config) > 0);
  return Object.fromEntries(Array.from({ length: seats }, (_, seat) => [
    seat, { blockers, draws: 1, startJoker: false },
  ]));
}

/** Only practice tables grant Tricks to bots. Never interrupt another seat's steal window. */
export function practiceTrick(state: GameState): Action | null {
  if (!state.config.tableTricks || state.steal) return null;
  if (state.phase === "turn" && state.activeSeat > 0) {
    const seat = state.activeSeat;
    if (legalActions(state, state.seats[seat].playerId).canExtraDraw) return { type: "extraDraw", seat };
  }
  if (state.phase === "jokerStandoff") {
    const seat = state.seats.findIndex((p, i) => i > 0 && legalActions(state, p.playerId).canBlockJoker);
    if (seat > 0) return { type: "blockJoker", seat };
  }
  return null;
}

/** On a Joker-free deck bots pair Extra Draw with Mulligan. Trade a low
 * ordinary card once, before the existing swap policy locks their hand. */
export function practiceMulligans(state: PracticeState): PracticeState {
  if (!state.config.tableTricks || jokerCount(state.config) || state.phase !== "swap") return state;
  let next = state;
  for (let seat = 1; seat < next.seats.length; seat++) {
    const player = next.seats[seat];
    if (player.lockedSwap) continue;
    const low = player.hand.find(c => ["3", "4", "5", "6"].includes(c.rank) && !powerOf(c.rank, state.config));
    if (!low) continue;
    const r = playTrick({ ...next, tricks: undefined }, ["mulligan"], { kind: "mulligan", ids: [low.id] }, 0, seat);
    if (!isViolation(r)) {
      next = { ...r.state, tricks: state.tricks, botMulligans: [...(next.botMulligans ?? []), seat] };
    }
  }
  return next;
}

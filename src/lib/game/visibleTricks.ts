import { jokerCount, type GameState, type GameView, type SeatView } from "@/engine";
import type { Trick } from "../journey/tricks";
import type { StoryState } from "../journey/trickPlay";

export type TrickSeat = SeatView & { visibleTricks?: { kind: Trick; spent: boolean }[] };

/** Project names and usage only. Never copy a peek, hand, card ID or draw choice. */
export function showSeatTricks(
  view: GameView, state: GameState, seat: number, equipped: readonly Trick[], used: readonly Trick[] = [],
) {
  const grant = state.powerUps?.[seat];
  const target: TrickSeat = view.seats[seat];
  target.visibleTricks = equipped.flatMap(kind => {
    const spent = kind === "startJokers" || (kind === "draws" ? grant?.draws === 0
      : kind === "blockers" ? grant?.blockers === 0 : used.includes(kind));
    if (kind === "blockers" && !spent && view.youSeat !== seat) return [];
    return [{ kind, spent }];
  });
}

export type PracticeState = StoryState & { botMulligans?: number[] };

export function practiceTrickView(view: GameView, state: PracticeState, equipped?: readonly Trick[]) {
  if (!state.config.tableTricks || !equipped) return view;
  showSeatTricks(view, state, 0, equipped, state.tricks?.used);
  const botPair: Trick[] = ["draws", jokerCount(state.config) ? "blockers" : "mulligan"];
  for (let i = 1; i < state.seats.length; i++) {
    showSeatTricks(view, state, i, botPair, state.botMulligans?.includes(i) ? ["mulligan"] : []);
  }
  return view;
}

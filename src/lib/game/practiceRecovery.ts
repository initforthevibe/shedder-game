import type { Action, GameState } from "@/engine";
import { shiftDeadlines } from "./practiceHold";

/** A null plan means the bots chose to wait (notably during a joker window). */
export type BotPlan = { action: Action; due: number } | null;

export interface LocalDeal {
  state: GameState;
  savedAt: number;
  /** Missing between a deadline resolving and the next scheduler step. */
  plan?: BotPlan;
  visits: [string, number][];
}

export interface DealRecovery {
  resume?: LocalDeal;
  save: (deal: LocalDeal) => void;
}

/** Pause both the engine clocks and the pending bot's thinking time. */
export function resumeDeal(deal: LocalDeal, now: number): LocalDeal {
  const elapsed = Math.max(0, now - deal.savedAt);
  return {
    ...deal,
    savedAt: now,
    state: shiftDeadlines(deal.state, elapsed),
    plan: deal.plan && { ...deal.plan, due: deal.plan.due + elapsed },
  };
}

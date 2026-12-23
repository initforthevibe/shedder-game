import { bestStarOf, type JourneyProgress } from "@/lib/journey/progress";
import { inventoryUsed, totalUsed, type PowerUpCounts } from "@/lib/journey/powerUps";
import type { JourneySave } from "@/lib/journey/recovery";
import type { JourneyResult } from "@/lib/journey/result";
import type { JourneyTable } from "@/lib/journey/table";
import type { StoryState } from "@/lib/journey/trickPlay";
import { KINDS, type Trick } from "@/lib/journey/tricks";
import baseline from "./story-baseline.json";
import { track } from "./track";

const rows: Record<string, number[]> = baseline.rows;

function simulation(table: JourneyTable, loadout: string) {
  // Old saves may still use the consumable inventory or tiered difficulty.
  if (!table.balanceVersion || table.star !== 1 || !table.equipped) return {};
  const row = rows[table.level.id + "/" + loadout];
  if (!row) return {};
  const [sim_wins, sim_clears, sim_used_1 = 0, sim_used_2 = 0] = row;
  return { sim_version: baseline.version, sim_games: baseline.games, sim_wins, sim_clears, sim_used_1, sim_used_2 };
}

function spent(table: JourneyTable, state: StoryState): Trick[] {
  const grant = state.powerUps?.[0];
  const counts = inventoryUsed(table.brought, grant, !!grant?.startJokerDealt);
  return KINDS.filter(k => table.equipped?.includes(k) && (
    k === "draws" || k === "blockers" || k === "startJokers"
      ? counts[k] > 0
      : state.tricks?.used.includes(k)
  ));
}

function stage(state: StoryState) {
  if (state.phase === "swap") return "swap";
  if (state.seats[0].hand.length) return "hand";
  return state.seats[0].faceUp.length ? "face_up" : "face_down";
}

/** One instance per attempt. Only accepted game checkpoints reach this observer.
 * Seed it from the restored deal so an already spent Trick is never counted again. */
export function journeyTracker(table: JourneyTable, before: JourneyProgress, resume?: JourneySave, enabled = true) {
  const level = table.level.id;
  const context = {
    level,
    boss: !!table.level.boss,
    replay: bestStarOf(before, level) > 0,
    balance: table.balanceVersion ?? 1,
    loadout: KINDS.filter(k => table.equipped?.includes(k)).join("+") || "none",
  };
  const used = new Set(resume ? spent(table, resume.deal.state) : []);
  const usage = () => ({ used_tricks: KINDS.filter(k => used.has(k)).join("+") || "none" });
  let started = false;
  let ended = false;
  let retried = false;
  let current = resume ? stage(resume.deal.state) : "swap";
  return {
    checkpoint(state: StoryState) {
      if (!enabled || ended) return;
      current = stage(state);
      if (!started) {
        started = true;
        if (resume) track("journey_resumed", { ...context, stage: current });
        else track("journey_started", { ...context, star: table.star });
      }
      for (const trick of spent(table, state)) {
        if (used.has(trick)) continue;
        used.add(trick);
        track("journey_trick_used", { ...context, trick });
      }
    },
    finish(result: JourneyResult, counts: PowerUpCounts) {
      if (!enabled || ended) return;
      ended = true;
      const event = !result.won ? "journey_lost" : result.passedOnly ? "journey_passed" : "journey_won";
      track(event, {
        ...context, ...usage(), ...simulation(table, context.loadout),
        star: result.earned, place: result.place, powerUps: totalUsed(counts),
      });
    },
    retry(afterClear: boolean) {
      if (!enabled || !ended || retried) return;
      retried = true;
      track("journey_retry", { ...context, after_clear: afterClear });
    },
    quit() {
      if (!enabled || ended) return;
      ended = true;
      track("journey_quit", { ...context, ...usage(), stage: current });
    },
  };
}

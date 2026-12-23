"use client";

import { playTrick, storyAction, trickOptions, type StoryState, type TrickMove } from "@/lib/journey/trickPlay";
import type { Trick } from "@/lib/journey/tricks";
import { shiftDeadlines } from "./practiceHold";
import { resumeDeal, type BotPlan, type DealRecovery } from "./practiceRecovery";
import { useCallback, useEffect, useRef, useState } from "react";
import { createGame, applyAction, legalActions, viewFor, isViolation } from "@/engine";
import type { Action, GameEvent, GameState, PowerUpGrant, RuleConfig } from "@/engine";
import { prelockBots, type BotOptions } from "./botMove";
import { createBotPolicy } from "./botLoop";
import type { BotDifficulty } from "./botDifficulty";
import { practiceTrickView } from "./visibleTricks";
import { practiceMulligans, practiceTrick } from "./tableTricks";
import { botToAct } from "./botToAct";

/** Every seat but the human's (seat 0). */
const botSeatsOf = (s: GameState): number[] => s.seats.map((_, i) => i).filter((i) => i > 0);

const HUMAN = "you";
const BOT_IDS = ["bot-1", "bot-2", "bot-3"];

// Bot "thinking" time before each move. Randomized so the table feels like
// humans taking a beat rather than instant robots, and so you get a moment to
// read what was just played before the turn comes back around. Kept under the
// steal / counter-8 window (stealMs, default 3000ms) so bots can still jump in
// on those interrupts in time.
const BOT_DELAY_MIN_MS = 1400;
const BOT_DELAY_MAX_MS = 2400;
const botDelayMs = () =>
  BOT_DELAY_MIN_MS + Math.random() * (BOT_DELAY_MAX_MS - BOT_DELAY_MIN_MS);

export function usePracticeGame(
  config: RuleConfig,
  onEvents: (events: GameEvent[]) => void,
  tax?: { winnerId: string; shitheadId: string },
  /**
   * Journey levels pass the bot dials (DEV-593) and may seat fewer bots (DEV-714: `botIds`, 1 to 3
   * of `bot-1`..`bot-3`; a duel has one). Practice passes its table's bots (1 to 3, DEV-1257); nothing means three.
   */
  options?: {
    recovery?: DealRecovery;
    equipped?: Trick[];
    stopOnHumanExit?: boolean;
    difficulty?: BotDifficulty;
    botIds?: readonly string[];
    setup?: (state: GameState) => GameState;
    /** Journey power-ups by seat index (DEV-1165), dealt by the engine before `setup` runs. */
    powerUps?: Record<number, PowerUpGrant>;
  },
) {
  const equipped = useRef(options?.equipped);
  const onEventsRef = useRef(onEvents);
  onEventsRef.current = onEvents;
  // Read once per game, like the config: the dials of one level never change mid-game.
  const botOptionsRef = useRef<BotOptions>({ difficulty: options?.difficulty });
  const setupRef = useRef(options?.setup);
  const powerUpsRef = useRef(options?.powerUps);
  const botIdsRef = useRef<readonly string[]>(options?.botIds && options.botIds.length > 0 ? options.botIds : BOT_IDS);

  const recovery = useRef(options?.recovery);
  const [bots] = useState(() => createBotPolicy(options?.recovery?.resume?.visits));
  // Undefined means no decision yet. Never reroll an already scheduled bot.
  const plan = useRef<BotPlan | undefined>(undefined);
  const holdSince = useRef<number | null>(null);
  const checkpoint = useCallback((state: GameState) => {
    recovery.current?.save({
      state, savedAt: holdSince.current ?? Date.now(), plan: plan.current, visits: bots.history(),
    });
  }, [bots]);
  const stopOnHumanExit = options?.stopOnHumanExit;
  const stateRef = useRef<StoryState | null>(null);
  const [, force] = useState(0);
  const rerender = useCallback(() => force((n) => n + 1), []);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  // Apply an action against the local state, surface events, re-render.
  // Returns whether the action was applied (false = engine rejected it).
  const applyLocal = useCallback((action: Action | { type: "trick"; move: TrickMove; at: number }): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    // Bot actions arrive without a real timestamp; stamp wall-clock time so the
    // engine's deadline math (turn + steal windows, via now(a) = a.at ?? 0) is
    // correct. Human send() and resolveDeadline already carry a real `at`.
    const stamped: typeof action = "at" in action && action.at ? action : { ...action, at: Date.now() };
    const res = stamped.type === "trick"
      ? playTrick(cur, equipped.current ?? [], stamped.move, stamped.at)
      : equipped.current && !cur.config.tableTricks ? storyAction(cur, stamped) : applyAction(cur, stamped);
    if (isViolation(res)) return false; // bot/human actions are pre-validated as legal
    if (action.type !== "trick") bots.remember(cur, action);
    stateRef.current = res.state;
    plan.current = undefined;
    // Terminal deals include the interval between games of a series. A
    // counted result clears the slot after the progress write.
    if (action.type === "resolveDeadline" || holdSince.current !== null || res.state.phase === "finished" || (stopOnHumanExit && res.state.finishedOrder.includes(HUMAN))) {
      checkpoint(res.state);
    }
    if (res.events.length) onEventsRef.current(res.events);
    rerender();
    return true;
  }, [bots, checkpoint, rerender, stopOnHumanExit]);

  // The scheduler heartbeat: resolve due deadlines, run a bot, or wait.
  const step = useCallback(() => {
    if (holdSince.current !== null) return;
    clearTimer();
    let s = stateRef.current;
    if (!s || s.phase === "finished" || (stopOnHumanExit && s.finishedOrder.includes(HUMAN))) return;

    if (s.tricks?.choosing) {
      plan.current = null;
      checkpoint(s);
      return;
    }
    // When the game enters swap phase (either from init or after a stupidTax resolves),
    // pre-lock any bots whose swap hasn't been locked yet so they skip straight to play.
    if (s.phase === "swap") {
      const before = s;
      s = prelockBots(practiceMulligans(s), botSeatsOf(s), botOptionsRef.current);
      if (s !== before) { stateRef.current = s; rerender(); }
    }

    const now = Date.now();
    const interruptDeadline = s.interrupt?.deadline ?? 0;
    // Both the turn phase and the stupid-tax phase carry a forfeit deadline on turnDeadline.
    const phaseDeadline = s.phase === "turn" || s.phase === "stupidTax" ? s.turnDeadline : 0;
    const stealDeadline = s.steal?.deadline ?? 0;

    // 1) settle a past-due deadline
    if (interruptDeadline > 0 && now >= interruptDeadline) {
      applyLocal({ type: "resolveDeadline", at: now });
      timerRef.current = setTimeout(step, 0);
      return;
    }
    if (phaseDeadline > 0 && now >= phaseDeadline) {
      applyLocal({ type: "resolveDeadline", at: now });
      timerRef.current = setTimeout(step, 0);
      return;
    }
    if (stealDeadline > 0 && now >= stealDeadline) {
      applyLocal({ type: "resolveDeadline", at: now });
      timerRef.current = setTimeout(step, 0);
      return;
    }

    // 2) Plan before saving so closing the app during a bot's turn preserves
    // both its chosen move and the remaining delay.
    if (plan.current === undefined) {
      const seat = botToAct(s, botOptionsRef.current);
      const action = practiceTrick(s) ?? (seat === null ? null : bots.choose(s, seat, botOptionsRef.current));
      plan.current = action ? { action, due: now + botDelayMs() } : null;
    }
    checkpoint(s);
    if (plan.current) {
      const { action, due } = plan.current;
      timerRef.current = setTimeout(() => {
        if (!applyLocal(action)) {
          plan.current = undefined;
          console.warn("[practice] bot move rejected; forcing pick-up", action);
          const cur = stateRef.current;
          if ("seat" in action && cur?.phase === "turn" && cur.activeSeat === action.seat && cur.pile.length > 0) {
            applyLocal({ type: "pickUpPile", seat: action.seat, at: Date.now() });
          }
        }
        step();
      }, Math.max(0, due - now));
      return;
    }

    // 3) otherwise wait until the nearest deadline (interrupt, turn, or steal), if any
    const deadlines = [interruptDeadline, phaseDeadline, stealDeadline].filter((d) => d > 0);
    if (deadlines.length) {
      const wait = Math.max(0, Math.min(...deadlines) - now) + 50;
      timerRef.current = setTimeout(step, wait);
    }
    // else: human's move with no timer — nothing to schedule.
  }, [applyLocal, bots, checkpoint, rerender, stopOnHumanExit]);

  // Init: create the game, pre-lock the bots (unless stupidTax resolves first), kick the scheduler. Once.
  useEffect(() => {
    const saved = recovery.current?.resume;
    if (saved) {
      // No new shuffle, boss edge, grants or bot swaps on a restored deal.
      const restored = resumeDeal(saved, Date.now());
      stateRef.current = restored.state;
      plan.current = restored.plan;
    } else if (!stateRef.current) {
      const seed = `practice-${Math.floor(Math.random() * 1e9)}`;
      let s = createGame({ seed, playerIds: [HUMAN, ...botIdsRef.current], config, now: Date.now(), tax, powerUps: powerUpsRef.current });
      if (setupRef.current) s = setupRef.current(s);
      stateRef.current = s;
    }
    rerender();
    step();
    return clearTimer;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Human action: inject seat 0 + at, apply, then let bots respond.
  const send = useCallback(async (clientAction: Record<string, unknown>) => {
    const s = stateRef.current;
    if (!s) return;
    const at = Date.now();
    const action = { ...clientAction, seat: 0, at } as unknown as Action;
    applyLocal(action);
    step();
  }, [applyLocal, step]);

  const playStoryTrick = useCallback((move: TrickMove) => {
    if (applyLocal({ type: "trick", move, at: Date.now() })) step();
  }, [applyLocal, step]);

  const s = stateRef.current;
  // An animation and the app being hidden can overlap. Pause the clock
  // once and resume only when both reasons have cleared.
  const pauses = useRef(new Set<"animation" | "background">());
  const pause = useCallback((reason: "animation" | "background", on: boolean) => {
    if (on) {
      pauses.current.add(reason);
      if (holdSince.current !== null) return;
      holdSince.current = Date.now();
      clearTimer();
      const cur = stateRef.current;
      if (cur && cur.phase !== "finished" && !(stopOnHumanExit && cur.finishedOrder.includes(HUMAN))) checkpoint(cur);
      return;
    }
    pauses.current.delete(reason);
    if (pauses.current.size || holdSince.current === null) return;
    const held = Math.max(0, Date.now() - holdSince.current);
    holdSince.current = null;
    if (stateRef.current) {
      stateRef.current = shiftDeadlines(stateRef.current, held);
      if (plan.current) plan.current.due += held;
      rerender();
    }
    step();
  }, [checkpoint, rerender, step, stopOnHumanExit]);
  const hold = useCallback((on: boolean) => pause("animation", on), [pause]);

  useEffect(() => {
    if (!recovery.current) return;
    const hide = () => pause("background", true);
    const visibility = () => pause("background", document.hidden);
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", hide);
    window.addEventListener("pageshow", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("pageshow", visibility);
    };
  }, [pause]);

  return {
    playStoryTrick,
    tricks: s && options?.equipped ? trickOptions(s, options.equipped) : null,
    earned: s?.tricks?.earned,
    view: s ? practiceTrickView(viewFor(s, HUMAN), s, options?.equipped) : null,
    seat: 0,
    legal: s ? legalActions(s, HUMAN) : null,
    send,
    resolving: false,
    lastError: null,
    serverNow: () => Date.now(),
    hold,
    // Journey power-ups (DEV-1165): the engine dealt the Starting Joker, so it counts as used.
    startJokerDealt: s?.powerUps?.[0]?.startJokerDealt === true,
  };
}

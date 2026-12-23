"use client";

import { shiftDeadlines } from "./practiceHold";
import { useCallback, useEffect, useRef, useState } from "react";
import { createGame, applyAction, legalActions, viewFor, isViolation } from "@/engine";
import type { Action, GameEvent, GameState, PowerUpGrant, RuleConfig } from "@/engine";
import { botMove, prelockBots, type BotOptions } from "./botMove";
import type { BotDifficulty } from "./botDifficulty";
import { botToAct } from "./botToAct";
import type { GameData } from "./useGame";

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
    difficulty?: BotDifficulty;
    botIds?: readonly string[];
    setup?: (state: GameState) => GameState;
    /** Journey power-ups by seat index (DEV-1165), dealt by the engine before `setup` runs. */
    powerUps?: Record<number, PowerUpGrant>;
  },
): GameData & { startJokerDealt: boolean } {
  const onEventsRef = useRef(onEvents);
  onEventsRef.current = onEvents;
  // Read once per game, like the config: the dials of one level never change mid-game.
  const botOptionsRef = useRef<BotOptions>({ difficulty: options?.difficulty });
  const setupRef = useRef(options?.setup);
  const powerUpsRef = useRef(options?.powerUps);
  const botIdsRef = useRef<readonly string[]>(options?.botIds && options.botIds.length > 0 ? options.botIds : BOT_IDS);

  const stateRef = useRef<GameState | null>(null);
  const [, force] = useState(0);
  const rerender = useCallback(() => force((n) => n + 1), []);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimer = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  // Apply an action against the local state, surface events, re-render.
  // Returns whether the action was applied (false = engine rejected it).
  const applyLocal = useCallback((action: Action): boolean => {
    const cur = stateRef.current;
    if (!cur) return false;
    // Bot actions arrive without a real timestamp; stamp wall-clock time so the
    // engine's deadline math (turn + steal windows, via now(a) = a.at ?? 0) is
    // correct. Human send() and resolveDeadline already carry a real `at`.
    const stamped: Action = "at" in action && action.at ? action : { ...action, at: Date.now() };
    const res = applyAction(cur, stamped);
    if (isViolation(res)) return false; // bot/human actions are pre-validated as legal
    stateRef.current = res.state;
    if (res.events.length) onEventsRef.current(res.events);
    rerender();
    return true;
  }, [rerender]);

  // The scheduler heartbeat: resolve due deadlines, run a bot, or wait.
  // While the table plays a last-card showdown the game holds: no bot moves and no deadlines
  // settle. `holdSince` is when the hold began (null: not holding).
  const holdSince = useRef<number | null>(null);

  const step = useCallback(() => {
    if (holdSince.current !== null) return;
    clearTimer();
    let s = stateRef.current;
    if (!s || s.phase === "finished") return;

    // When the game enters swap phase (either from init or after a stupidTax resolves),
    // pre-lock any bots whose swap hasn't been locked yet so they skip straight to play.
    if (s.phase === "swap") {
      const before = s;
      s = prelockBots(s, botSeatsOf(s), botOptionsRef.current);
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

    // 2) a bot acts
    const seat = botToAct(s, botOptionsRef.current);
    if (seat !== null) {
      const action = botMove(s, seat, botOptionsRef.current);
      if (action) {
        timerRef.current = setTimeout(() => {
          if (!applyLocal(action)) {
            // Defense-in-depth: bots only ever propose legal moves, but if one is
            // somehow rejected, don't let the scheduler retry it forever — force
            // the bot to pick up the pile (always legal on its turn) so play can't
            // wedge on a silently-swallowed violation.
            console.warn("[practice] bot move rejected; forcing pick-up", action);
            const cur = stateRef.current;
            if (cur && cur.phase === "turn" && cur.activeSeat === seat && cur.pile.length > 0) {
              applyLocal({ type: "pickUpPile", seat, at: Date.now() });
            }
          }
          step();
        }, botDelayMs());
        return;
      }
    }

    // 3) otherwise wait until the nearest deadline (interrupt, turn, or steal), if any
    const deadlines = [interruptDeadline, phaseDeadline, stealDeadline].filter((d) => d > 0);
    if (deadlines.length) {
      const wait = Math.max(0, Math.min(...deadlines) - now) + 50;
      timerRef.current = setTimeout(step, wait);
    }
    // else: human's move with no timer — nothing to schedule.
  }, [applyLocal, rerender]);

  // Init: create the game, pre-lock the bots (unless stupidTax resolves first), kick the scheduler. Once.
  useEffect(() => {
    const seed = `practice-${Math.floor(Math.random() * 1e9)}`;
    let s = createGame({ seed, playerIds: [HUMAN, ...botIdsRef.current], config, now: Date.now(), tax, powerUps: powerUpsRef.current });
    // A journey boss edge (DEV-1002) changes the deal before anyone acts.
    if (setupRef.current) s = setupRef.current(s);
    // Pre-lock bots only when we're already in swap phase. When losersTax is on
    // and a prior result was passed, the game opens in "stupidTax" — bots are
    // locked after the tax resolves (the scheduler drives the bot winner, then
    // the phase becomes "swap" and the lockSwap loop below doesn't apply yet).
    if (s.phase === "swap") s = prelockBots(s, botSeatsOf(s), botOptionsRef.current);
    stateRef.current = s;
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

  const s = stateRef.current;
  // On release every running deadline moves back by the time held (`shiftDeadlines`), then play
  // goes on: nothing expires during a reveal and nobody loses clock time to it.
  const hold = useCallback(
    (on: boolean) => {
      if (on) {
        if (holdSince.current !== null) return;
        holdSince.current = Date.now();
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = null;
        return;
      }
      if (holdSince.current === null) return;
      const held = Date.now() - holdSince.current;
      holdSince.current = null;
      if (stateRef.current) {
        stateRef.current = shiftDeadlines(stateRef.current, held);
        rerender();
      }
      step();
    },
    [rerender, step],
  );

  return {
    view: s ? viewFor(s, HUMAN) : null,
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

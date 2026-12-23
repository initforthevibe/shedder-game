"use client";

import { useEffect, useRef } from "react";
import type { GameEvent } from "@/engine/types";
import type { GameView } from "@/engine/view";
import {
  BOT_EMOTE,
  admit,
  idleReactions,
  mayReact,
  newBotEmoteMemory,
  reactionsForBatch,
  type BotEmote,
  type BotEmoteMemory,
  type BotSeat,
  type TableMoment,
} from "./botEmotes";
import { PRACTICE_BOT_IDS, talkativenessOf } from "./practiceBots";

/**
 * Practice bots react with emotes (DEV-590). One evaluation per delivered event batch plus a slow
 * idle check; every reaction waits its short delay in a timer, and is dropped when the table is
 * then in a showdown, a burn moment, a held view or game over. All timers are cleared on unmount
 * (quit, play again and a new game remount the practice table). Pure rules: `botEmotes.ts`.
 */
export function useBotEmotes(args: {
  /** Practice only: false makes the hook inert. */
  enabled: boolean;
  view: GameView | null;
  lastEvents: { events: GameEvent[]; seq: number };
  /** Seat id and avatar of each seat, by profile id. */
  players: readonly { profile_id: string; avatar: string | null }[];
  moment: TableMoment;
  /** Shows one bot's emote (seat reaction and play-log line). */
  onEmote: (bot: BotEmote) => void;
}): void {
  const { enabled, view, lastEvents, players, moment, onEmote } = args;

  // Latest values for the timers; written in an effect, read only from timers and effects.
  const latest = useRef({ view, moment, onEmote, players });
  useEffect(() => {
    latest.current = { view, moment, onEmote, players };
  });

  const memoryRef = useRef<BotEmoteMemory | null>(null);
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const botsOf = (v: GameView): BotSeat[] => {
    const out: BotSeat[] = [];
    v.seats.forEach((s, seat) => {
      if (!(PRACTICE_BOT_IDS as readonly string[]).includes(s.playerId)) return;
      const avatar = latest.current.players.find((p) => p.profile_id === s.playerId)?.avatar ?? "";
      out.push({ seat, id: s.playerId, talkativeness: talkativenessOf(avatar) });
    });
    return out;
  };

  const schedule = (wishes: BotEmote[]) => {
    if (wishes.length === 0) return;
    const mem = memoryRef.current;
    if (!mem) return;
    const { shown, memory } = admit(wishes, mem, Date.now());
    memoryRef.current = memory;
    for (const w of shown) {
      const t = setTimeout(() => {
        timers.current.delete(t);
        const cur = latest.current;
        if (!cur.view || !mayReact(cur.moment)) return;
        cur.onEmote(w);
      }, w.delayMs);
      timers.current.add(t);
    }
  };

  // One evaluation per delivered batch.
  const seenSeq = useRef<number | null>(null);
  useEffect(() => {
    if (!enabled || !view || seenSeq.current === lastEvents.seq) return;
    seenSeq.current = lastEvents.seq;
    const bots = botsOf(view);
    if (!memoryRef.current || lastEvents.events.some((e) => e.type === "GAME_STARTED")) {
      memoryRef.current = newBotEmoteMemory(bots, Date.now(), Math.random);
    }
    // Nothing is judged here about showdowns or burns: the table is checked when the reaction is due.
    const humanSeat = view.youSeat ?? 0;
    schedule(reactionsForBatch(lastEvents.events, bots, humanSeat, Math.random));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, lastEvents.seq, !!view]);

  // Idle chatter.
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      const v = latest.current.view;
      const mem = memoryRef.current;
      if (!v || !mem || !mayReact({ ...latest.current.moment, phase: v.phase })) return;
      const res = idleReactions({
        bots: botsOf(v),
        memory: mem,
        now: Date.now(),
        rand: Math.random,
        phase: v.phase,
        activeSeat: v.activeSeat,
        humanSeat: v.youSeat ?? 0,
        interruptOpen: v.interrupt !== null || v.steal !== null,
      });
      memoryRef.current = res.memory;
      schedule(res.wishes);
    }, BOT_EMOTE.idleCheckMs);
    return () => clearInterval(id);
  }, [enabled]);

  // Unmount: nothing may fire afterwards.
  useEffect(() => {
    const set = timers.current;
    return () => {
      set.forEach(clearTimeout);
      set.clear();
    };
  }, []);
}

import { useSyncExternalStore } from "react";
import type { FeedLogLine } from "./feedItems";

/** How many play-log lines are kept; older ones fall off the front. */
export const PLAY_LOG_MAX = 80;

/**
 * The running play-log as a tiny external store. The table appends to it when an event batch
 * arrives (from an effect, which must not set state), and only the table subscribes. Held above
 * the feeds so a feed that mounts later (the chat sheet, the side panel) never loses history.
 */
export interface PlayLog {
  get: () => FeedLogLine[];
  /** Adds lines, stamped `at`; ids continue from the last one. Keeps the newest PLAY_LOG_MAX. */
  append: (lines: readonly { text: string; accent?: string }[], at: number) => void;
  /** Empties the log and restarts the ids (a new game). */
  reset: () => void;
  subscribe: (listener: () => void) => () => void;
}

/** True when an event batch deals a new game, so the previous game's lines must go. */
export function startsNewGame(events: readonly { type: string }[]): boolean {
  return events.some((e) => e.type === "GAME_STARTED");
}

const EMPTY: FeedLogLine[] = [];

export function createPlayLog(): PlayLog {
  let lines: FeedLogLine[] = EMPTY;
  let nextId = 0;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  return {
    get: () => lines,
    append: (fresh, at) => {
      if (fresh.length === 0) return;
      const added = fresh.map((l) => ({ id: nextId++, text: l.text, accent: l.accent, at }));
      lines = [...lines, ...added].slice(-PLAY_LOG_MAX);
      emit();
    },
    reset: () => {
      nextId = 0;
      if (lines === EMPTY) return;
      lines = EMPTY;
      emit();
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** The log's lines; re-renders the caller when a line is added or the log is reset. */
export function usePlayLog(store: PlayLog): FeedLogLine[] {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

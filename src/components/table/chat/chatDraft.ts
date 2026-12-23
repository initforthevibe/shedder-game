import { useSyncExternalStore } from "react";

/**
 * The unsent chat text as a tiny external store, so it can outlive the feed's mount (the phone's
 * sheet and the desktop panel are different mounts) while only the feed re-renders when it
 * changes: the owner (GameTableView) holds the store object, which never changes, and nothing
 * else subscribes. One store per room mount; the feed clears it on send.
 */
export interface ChatDraft {
  get: () => string;
  set: (text: string) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createChatDraft(): ChatDraft {
  let text = "";
  const listeners = new Set<() => void>();
  return {
    get: () => text,
    set: (next) => {
      if (next === text) return;
      text = next;
      listeners.forEach((l) => l());
    },
    subscribe: (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

/** The draft's text and its setter; re-renders only the caller when it changes. */
export function useChatDraft(store: ChatDraft): [string, (text: string) => void] {
  const text = useSyncExternalStore(store.subscribe, store.get, () => "");
  return [text, store.set];
}

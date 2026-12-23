"use client";

import { useSyncExternalStore } from "react";
import { track } from "@/lib/analytics/track";
import { createClient } from "@/lib/supabase/client";
import { onJourneyProgressChange } from "@/lib/journey/store";
import { DEFAULT_SKIN, isTableSkinId, type TableSkinId } from "./skins";

/**
 * The signed-in player's own table skin (DEV-1009), one store for the page's life: the table, the
 * table menu picker and the account picker share it. It reads the local session first, so a
 * signed-out visitor makes no request and keeps the default felt. A pick shows at once and is
 * saved in the background; a refused or failed save puts the previous skin back.
 */
export interface SkinState {
  skin: TableSkinId;
  /** Unlocked skins from the server, null until loaded (or when signed out). */
  owned: readonly TableSkinId[] | null;
  signedIn: boolean;
  /** The last save failed (cleared by the next pick). */
  failed: boolean;
}

export interface SkinDeps {
  session(): Promise<boolean>;
  fetchSkin(): Promise<{ skin: TableSkinId; owned: TableSkinId[] } | null>;
  putSkin(id: TableSkinId): Promise<boolean>;
  /** Calls back when the account may have changed (sign-in, sign-out, a new unlock); returns an unsubscribe. */
  watch?(onChange: () => void): () => void;
}

export interface SkinStore {
  get(): SkinState;
  subscribe(listener: () => void): () => void;
  load(): Promise<void>;
  /** Forget what was loaded and read it again (the session or the unlocks changed). */
  reload(): Promise<void>;
  pick(id: TableSkinId): Promise<boolean>;
}

export const INITIAL_SKIN_STATE: SkinState = { skin: DEFAULT_SKIN, owned: null, signedIn: false, failed: false };

export function createSkinStore(deps: SkinDeps): SkinStore {
  let state: SkinState = INITIAL_SKIN_STATE;
  let loading: Promise<void> | null = null;
  // Every load and pick takes a ticket: an older load never overwrites a newer pick, and a failed
  // pick only rolls back while no newer pick has started.
  let ticket = 0;
  let unwatch: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const set = (next: SkinState) => {
    state = next;
    listeners.forEach((l) => l());
  };
  const load = () => {
    loading ??= (async () => {
      const mine = ++ticket;
      try {
        const signedIn = await deps.session();
        if (mine !== ticket) return;
        if (!signedIn) {
          set(INITIAL_SKIN_STATE);
          return;
        }
        if (!state.signedIn) set({ ...state, signedIn: true });
        const loaded = await deps.fetchSkin();
        if (loaded && mine === ticket) set({ ...state, signedIn: true, skin: loaded.skin, owned: loaded.owned });
      } catch {
        // keep what is shown
      }
    })();
    return loading;
  };
  const reload = () => {
    loading = null;
    return load();
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      unwatch ??= deps.watch?.(() => void reload()) ?? null;
      void load();
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    reload,
    async pick(id) {
      const mine = ++ticket;
      const before = state.skin;
      set({ ...state, skin: id, failed: false });
      let ok = false;
      try {
        ok = await deps.putSkin(id);
      } catch {
        ok = false;
      }
      if (!ok && mine === ticket) set({ ...state, skin: before, failed: true });
      return ok;
    },
  };
}

const browserDeps: SkinDeps = {
  async session() {
    const { data } = await createClient().auth.getSession();
    return Boolean(data.session?.user.id);
  },
  async fetchSkin() {
    const res = await fetch("/api/account/table-skin", { cache: "no-store" });
    if (!res.ok) return null;
    const body = (await res.json()) as { skin?: unknown; owned?: unknown };
    if (!isTableSkinId(body.skin)) return null;
    const owned = Array.isArray(body.owned) ? body.owned.filter(isTableSkinId) : [DEFAULT_SKIN];
    return { skin: body.skin, owned };
  },
  watch(onChange) {
    const { data } = createClient().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") onChange();
    });
    // A journey win is pushed to the account in the background (useJourneySync): read the unlocks again
    // a moment later, once the server knows the new star.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const offProgress = onJourneyProgressChange(() => {
      clearTimeout(timer);
      timer = setTimeout(onChange, 3000);
    });
    return () => {
      clearTimeout(timer);
      data.subscription.unsubscribe();
      offProgress();
    };
  },
  async putSkin(id) {
    const res = await fetch("/api/account/table-skin", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ skin: id }) });
    return res.ok;
  },
};

let shared: SkinStore | null = null;
function store(): SkinStore {
  shared ??= createSkinStore(browserDeps);
  return shared;
}

const serverSnapshot = () => INITIAL_SKIN_STATE;
const subscribeShared = (listener: () => void) => store().subscribe(listener);
const snapshotShared = () => store().get();

export function useTableSkin(): SkinState & { pick(id: TableSkinId): Promise<boolean> } {
  const s = useSyncExternalStore(subscribeShared, snapshotShared, serverSnapshot);
  return {
    ...s,
    pick: async (id) => {
      const ok = await store().pick(id);
      if (ok) track("table_skin_changed", { skin: id });
      return ok;
    },
  };
}

"use client";

import { useSyncExternalStore } from "react";
import { blockRequest, fetchBlocked, unblockRequest, type ModOutcome } from "./client";

// The signed-in player's own block list, in memory only (never localStorage): fetched once per page
// session when something first subscribes (the room chat), and kept current by block and unblock.
// Nothing here is sent anywhere but the player's own GET /api/blocks. (DEV-592)

const EMPTY: ReadonlySet<string> = new Set();
let ids: ReadonlySet<string> = EMPTY;
let started = false;
const listeners = new Set<() => void>();

function emit(next: ReadonlySet<string>) {
  ids = next;
  listeners.forEach((l) => l());
}

function ensureLoaded() {
  if (started) return;
  started = true;
  void fetchBlocked().then((res) => {
    if (res.kind === "ok") {
      // Merge: a block made while the list was loading must not be lost.
      emit(new Set([...ids, ...res.blocked.map((b) => b.id)]));
    } else {
      started = false; // try again on the next subscribe
    }
  });
}

function subscribeLoading(listener: () => void) {
  listeners.add(listener);
  ensureLoaded();
  return () => {
    listeners.delete(listener);
  };
}

/** Listens without loading: practice and signed-out screens make no network call for the list. */
function subscribePassive(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The ids the player has blocked (empty until the first load). `enabled` false never fetches. */
export function useBlockedIds(enabled = true): ReadonlySet<string> {
  return useSyncExternalStore(
    enabled ? subscribeLoading : subscribePassive,
    () => ids,
    () => EMPTY,
  );
}

export function addBlockedLocal(id: string) {
  if (!ids.has(id)) emit(new Set([...ids, id]));
}

export function removeBlockedLocal(id: string) {
  if (!ids.has(id)) return;
  const next = new Set(ids);
  next.delete(id);
  emit(next);
}

/** Block through the API and, when it went through, hide that player's chat at once. */
export async function blockAndRemember(id: string): Promise<ModOutcome> {
  const outcome = await blockRequest(id);
  if (outcome === "ok") addBlockedLocal(id);
  return outcome;
}

/** Unblock through the API and show that player's chat again. */
export async function unblockAndForget(id: string): Promise<ModOutcome> {
  const outcome = await unblockRequest(id);
  if (outcome === "ok") removeBlockedLocal(id);
  return outcome;
}

/** Test hook: forget everything. */
export function resetBlockStoreForTests() {
  ids = EMPTY;
  started = false;
  listeners.clear();
}

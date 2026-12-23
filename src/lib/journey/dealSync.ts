import { parseJourneySave, type JourneySave } from "./recovery";

export type RemoteDeal = { revision: string | null; snapshot: string | null };
type Write = { base: string | null; revision: string; snapshot: string | null };
export interface DealTransport {
  read(): Promise<RemoteDeal>;
  write(change: Write): Promise<"saved" | "conflict">;
}
export type SyncStatus = "ready" | "offline" | "conflict" | "storage";

export function dealTransport(account: string): DealTransport {
  const url = "/api/journey/deal";
  const headers = { "x-journey-account": account, "Content-Type": "application/json" };
  return {
    async read() {
      const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(4500) });
      if (!res.ok) throw new Error("Checkpoint unavailable");
      const data = await res.json();
      if (!(data.revision === null || typeof data.revision === "string") ||
          !(data.snapshot === null || typeof data.snapshot === "string")) throw new Error("Invalid checkpoint");
      return data;
    },
    async write(change) {
      const body = JSON.stringify(change);
      const res = await fetch(url, {
        method: "POST", headers, body, signal: AbortSignal.timeout(8000),
        keepalive: new Blob([body]).size < 64000,
      });
      if (res.status === 409) return "conflict";
      if (!res.ok || (await res.json()).revision !== change.revision) throw new Error("Checkpoint not saved");
      return "saved";
    },
  };
}

// A single atomic local write keeps the hand, its parent revision and any
// outstanding request together, even if the app dies before the reply.
type Cache = RemoteDeal & { pending: string | null; sending: string | null };
function clean(remote: RemoteDeal): Cache {
  return { ...remote, pending: null, sending: null };
}

function readCache(raw: string | null): Cache {
  const empty = clean({ revision: null, snapshot: null });
  if (!raw) return empty;
  try {
    const data = JSON.parse(raw);
    // Migrate on-device games from before account sync.
    if (data.v === 1 && parseJourneySave(raw)) return { ...empty, snapshot: raw, pending: crypto.randomUUID() };
    if (data.v === 2 && [data.revision, data.pending, data.sending].every(id => id === null || typeof id === "string") &&
        (data.snapshot === null || parseJourneySave(data.snapshot))) return data;
  } catch { /* fall back to the account */ }
  return empty;
}

// A lost acknowledgement isn't a competing writer. The server may already
// have accepted an earlier checkpoint while newer moves were queued locally.
function reconcile(local: Cache, remote: RemoteDeal): Cache {
  if (local.pending && remote.revision === local.revision) return local;
  if (local.pending && local.sending && remote.revision === local.sending && local.pending !== local.sending) {
    return { ...local, revision: remote.revision, sending: null };
  }
  return clean(remote);
}

export function openSyncedDeal(
  account: string, storage: Pick<Storage, "getItem" | "setItem"> | null,
  remote: RemoteDeal | null, api: DealTransport, report: (status: SyncStatus) => void,
) {
  const key = "shithead.journey.deal." + account;
  let previous: string | null = null;
  try { previous = storage?.getItem(key) ?? null; } catch { storage = null; }
  const local = readCache(previous);
  const cache = remote ? reconcile(local, remote) : local;
  let blocked = false;
  let busy = false;
  let disposed = false;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function conflict() {
    blocked = true;
    report("conflict");
  }

  function persist() {
    if (!storage) return;
    try {
      if (storage.getItem(key) !== previous) return conflict();
      const raw = JSON.stringify({ ...cache, v: 2 });
      if (previous === raw) return;
      storage.setItem(key, raw);
      previous = raw;
    } catch {
      storage = null;
      report("storage");
    }
  }

  async function flush() {
    if (busy || blocked || !cache.pending) return;
    clearTimeout(retry);
    busy = true;
    try {
      while (cache.pending && !blocked) {
        const revision: string = cache.pending;
        const change = { base: cache.revision, revision, snapshot: cache.snapshot };
        // After an interrupted upload, check if it landed before replacing
        // its ID with that of a newer move.
        if (cache.sending && cache.sending !== revision) {
          const latest = await api.read();
          if (latest.revision !== cache.revision && latest.revision !== cache.sending) return conflict();
          cache.revision = latest.revision;
          cache.sending = null;
          continue;
        }
        cache.sending = revision;
        persist();
        if (blocked) return;
        if (await api.write(change) === "conflict") {
          const latest = await api.read();
          if (latest.revision !== revision) return conflict();
        }
        cache.revision = revision;
        cache.sending = null;
        if (cache.pending === revision) cache.pending = null;
        persist();
      }
      if (!blocked) report(storage ? "ready" : "storage");
    } catch {
      report(storage ? "offline" : "storage");
      if (!disposed) retry = setTimeout(flush, 15000);
    } finally {
      busy = false;
    }
  }

  // The map can stay open while a player moves to another device. Check
  // again on return without racing a move that started during the read.
  async function refresh() {
    if (blocked || disposed || busy) return;
    if (cache.pending) return flush();
    clearTimeout(retry);
    const base = cache.revision;
    try {
      const latest = await api.read();
      if (disposed || blocked || cache.pending || cache.revision !== base) return;
      if (latest.revision !== base) return conflict();
      report(storage ? "ready" : "storage");
    } catch {
      if (disposed || blocked || cache.pending || cache.revision !== base) return;
      report(storage ? "offline" : "storage");
      retry = setTimeout(refresh, 15000);
    }
  }

  persist();
  if (!remote && !cache.pending) retry = setTimeout(refresh, 15000);
  if (!blocked) report(!storage ? "storage" : remote ? "ready" : "offline");
  void flush();
  return {
    resume: cache.snapshot ? parseJourneySave(cache.snapshot) : null,
    write(save: JourneySave | null) {
      if (blocked || disposed) return false;
      if (!save && !cache.snapshot) return true;
      cache.snapshot = save && JSON.stringify({ v: 1, ...save });
      cache.pending = crypto.randomUUID();
      persist();
      void flush();
      return !blocked;
    },
    refresh,
    dispose() {
      disposed = true;
      clearTimeout(retry);
    },
  };
}

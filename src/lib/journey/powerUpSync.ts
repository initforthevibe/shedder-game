import { mergeSpent, parseSpent, type PowerUpCounts } from "./powerUps";

/**
 * Browser calls that keep the spent power-ups on the account (DEV-1165), shaped like `sync.ts`: they
 * never throw and never show server text. The answer is the account's spent counts, or null when they
 * could not be had (signed out, offline, rate limited, the route not live yet). Spent only ever goes
 * up, so the merge is the larger count per kind and the device never lowers its own.
 */
const URL_POWER_UPS = "/api/journey/power-ups";

const SPENT_KEYS = ["blockers", "draws", "startJokers"] as const;

async function readSpent(res: Response): Promise<PowerUpCounts | null> {
  if (!res.ok) return null;
  const body: unknown = await res.json();
  if (typeof body !== "object" || body === null) return null;
  const spent = (body as { spent?: unknown }).spent;
  if (typeof spent !== "object" || spent === null || !SPENT_KEYS.every((key) => key in spent)) return null;
  return parseSpent(spent);
}

/** GET: the account's own spent counts. */
export async function pullSpent(): Promise<PowerUpCounts | null> {
  try {
    return await readSpent(await fetch(URL_POWER_UPS, { credentials: "same-origin", cache: "no-store" }));
  } catch {
    return null;
  }
}

/** POST the device's spent counts; the answer is the account's counts after the server's rules. */
export async function pushSpentToAccount(spent: PowerUpCounts): Promise<PowerUpCounts | null> {
  try {
    return await readSpent(
      await fetch(URL_POWER_UPS, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spent: { blockers: spent.blockers, draws: spent.draws, startJokers: spent.startJokers } }),
      }),
    );
  } catch {
    return null;
  }
}

const same = (a: PowerUpCounts, b: PowerUpCounts) => a.blockers === b.blockers && a.draws === b.draws && a.startJokers === b.startJokers;

/** What to do after a pull: the merged counts, whether the device must be rewritten and whether the account must be told. */
export function reconcileSpent(local: PowerUpCounts, server: PowerUpCounts): { merged: PowerUpCounts; writeLocal: boolean; pushServer: boolean } {
  const merged = mergeSpent(local, server);
  return { merged, writeLocal: !same(merged, local), pushServer: !same(merged, server) };
}

export interface SpentSyncDeps {
  pull: () => Promise<PowerUpCounts | null>;
  push: (spent: PowerUpCounts) => Promise<PowerUpCounts | null>;
  get: () => PowerUpCounts;
  /** Merges by max into the device (`setSpentPowerUps`). */
  set: (spent: PowerUpCounts) => void;
}

/**
 * Pull once, merge by max, write whichever side knew less. A null pull (signed out, offline) does
 * nothing at all. The caller runs this only AFTER the progress sync has landed, because the server
 * caps spent at what the stored progress has earned.
 */
export async function syncSpentPowerUps(deps: SpentSyncDeps): Promise<void> {
  const server = await deps.pull();
  if (!server) return;
  const { merged, writeLocal, pushServer } = reconcileSpent(deps.get(), server);
  if (writeLocal) deps.set(merged);
  if (!pushServer) return;
  const answer = await deps.push(merged);
  // Fold the account's answer in by max; it can only raise the device, never lower it.
  if (!answer) return;
  const next = mergeSpent(merged, answer);
  if (!same(next, merged)) deps.set(next);
}

/**
 * One queue for the account pushes (progress and spent). A pass records its win and its spend in the
 * same tick; the server caps spent at the STORED progress, so a spent push that overtook a late or
 * failed progress push would be cut down. Running every push after the one queued before it keeps
 * the order. A failed task never blocks the next. If the server's answer is still lower, the device
 * keeps its higher count (`mergeSpent` only raises), so the next push or pull settles it.
 */
export function createPushQueue(): <T>(task: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return <T>(task: () => Promise<T>) => {
    const run = tail.then(task, task);
    tail = run.catch(() => undefined);
    return run;
  };
}

// A cheap per-address limit for the /ingest proxy. Pure: the caller owns the map and the clock.
//
// Why not the Postgres limiter (`rateLimit`, check_rate_limit) the join routes use: that is a
// database round trip per call, and posthog-js posts many small batches. Doubling every capture
// with a Supabase write would cost more than the abuse it stops. A token bucket in the
// instance's memory costs nothing. The price: each warm function instance counts on its own, so
// the limit is per address per instance, and a cold start forgets it. That is enough here: the
// goal is to stop one address from turning the domain into a free event relay, not exact accounting.

export type Bucket = { tokens: number; updatedAt: number };

export const INGEST_BURST = 300; // requests an address may send in one go
export const INGEST_PER_MINUTE = 300; // steady rate once the burst is spent
export const INGEST_MAX_TRACKED = 5_000; // addresses held at once; bounds memory

export type TakeResult = { ok: true } | { ok: false; retryAfterSeconds: number };

/**
 * Takes one token for `key` from its bucket (created full). Refills continuously at
 * `perMinute / 60` tokens a second up to `burst`. Mutates `buckets`; when more than `maxTracked`
 * addresses are held, buckets that have refilled completely are dropped first, then the oldest.
 */
export function takeToken(
  buckets: Map<string, Bucket>,
  key: string,
  now: number,
  options: { burst?: number; perMinute?: number; maxTracked?: number } = {},
): TakeResult {
  const burst = options.burst ?? INGEST_BURST;
  const perMinute = options.perMinute ?? INGEST_PER_MINUTE;
  const maxTracked = options.maxTracked ?? INGEST_MAX_TRACKED;
  const perMs = perMinute / 60_000;

  const existing = buckets.get(key);
  const elapsed = existing ? Math.max(0, now - existing.updatedAt) : 0;
  const tokens = existing ? Math.min(burst, existing.tokens + elapsed * perMs) : burst;

  // Re-insert so Map order stays oldest-first by last use.
  buckets.delete(key);
  if (tokens < 1) {
    buckets.set(key, { tokens, updatedAt: now });
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((1 - tokens) / perMs / 1000)) };
  }
  buckets.set(key, { tokens: tokens - 1, updatedAt: now });
  if (buckets.size > maxTracked) evict(buckets, now, burst, perMs, maxTracked);
  return { ok: true };
}

function evict(buckets: Map<string, Bucket>, now: number, burst: number, perMs: number, maxTracked: number): void {
  for (const [key, b] of buckets) {
    if (Math.min(burst, b.tokens + (now - b.updatedAt) * perMs) >= burst) buckets.delete(key);
  }
  // Still too many: drop the least recently used (Map keeps insertion order).
  for (const key of buckets.keys()) {
    if (buckets.size <= maxTracked) break;
    buckets.delete(key);
  }
}

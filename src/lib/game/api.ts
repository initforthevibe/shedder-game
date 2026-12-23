import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { userIdFromClaims } from "@/lib/auth/claimsUser";

export async function requireUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user; // null when signed out
}

/**
 * The caller's player id for the hot game routes (move, view, resolve), from the session's verified
 * claims: no Auth-server round trip (see `userIdFromClaims`). Null when signed out. Routes that
 * touch the account itself keep `requireUser()`.
 */
export async function requireUserId(): Promise<{ id: string } | null> {
  const supabase = await createClient();
  const local = userIdFromClaims(await supabase.auth.getClaims().catch(() => null));
  if (local) return local;
  // Local verification said "nobody" (signed out, or something it could not verify): ask the Auth
  // server before answering 401, so a verification problem can slow a move down but never lock a
  // signed-in player out.
  const { data: { user } } = await supabase.auth.getUser();
  return user ? { id: user.id } : null;
}

export function jsonError(status: number, error: string) {
  return NextResponse.json({ error }, { status });
}

/**
 * Fire-and-forget realtime broadcast over HTTP (no websocket in routes).
 * `private: true` — the room channels are private (RLS on realtime.messages, see
 * migration 0005); messages must be flagged private to route to private
 * subscribers. The service_role key authorizes the send and bypasses RLS.
 */
export async function broadcast(topic: string, event: string, payload: unknown) {
  await broadcastMany([{ topic, event, payload }]);
}

/**
 * Several broadcast messages in ONE HTTP call (the Realtime API takes a `messages` array). Every
 * message is sent `private: true`, whatever the caller passes: nothing here may ever go out on a
 * public topic. Never throws; a failure is logged (clients fall back to refetching).
 */
export async function broadcastMany(messages: { topic: string; event: string; payload: unknown }[]) {
  if (messages.length === 0) return;
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY!}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: messages.map(({ topic, event, payload }) => ({ topic, event, payload, private: true })),
      }),
    });
    if (!res.ok) console.error("broadcast failed", res.status, await res.text());
  } catch (error) {
    console.error("broadcast failed", error);
  }
}

/**
 * Per-user rate limit (audit RTE-001). Returns true if the request is allowed.
 * Backed by a Postgres fixed-window counter (migration 0006) via the service
 * role. Fails OPEN — if the limiter errors we let the request through rather
 * than lock players out of a live game; this guards against abuse, not DDoS.
 */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const db = createServiceClient();
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate limit check failed", error);
    return true; // fail-open
  }
  return data === true;
}

export { createServiceClient };

import type { FriendsPage, Suggestion } from "./types";
import type { FriendsTab } from "./rules";

// Browser calls for followers and following (DEV-580). Never throws, and no server text ever
// reaches the screen: every outcome is one of a few fixed kinds.

export type FollowOutcome = "ok" | "limit" | "gone" | "error";

async function send(method: "POST" | "DELETE", playerId: string): Promise<FollowOutcome> {
  try {
    const res = await fetch(`/api/follows/${encodeURIComponent(playerId)}`, { method, credentials: "same-origin" });
    if (res.ok) return "ok";
    if (res.status === 409) return "limit";
    if (res.status === 404) return "gone";
    return "error";
  } catch {
    return "error";
  }
}

export const followRequest = (playerId: string) => send("POST", playerId);
export const unfollowRequest = (playerId: string) => send("DELETE", playerId);

export type PageLookup = { kind: "ok"; page: FriendsPage } | { kind: "error" };

/** GET /api/follows. `before` is the previous page's `next` cursor. */
export async function fetchFriendsPage(tab: FriendsTab, before: string | null, signal?: AbortSignal): Promise<PageLookup> {
  try {
    const qs = new URLSearchParams({ tab });
    if (before) qs.set("before", before);
    const res = await fetch(`/api/follows?${qs.toString()}`, { signal, credentials: "same-origin" });
    if (!res.ok) return { kind: "error" };
    const page = (await res.json()) as FriendsPage;
    if (!Array.isArray(page?.rows)) return { kind: "error" };
    return { kind: "ok", page: { rows: page.rows, next: typeof page.next === "string" ? page.next : null } };
  } catch {
    return { kind: "error" };
  }
}

export type SuggestionsLookup = { kind: "ok"; suggestions: Suggestion[] } | { kind: "error" };

/** GET /api/follows/suggestions. */
export async function fetchSuggestions(signal?: AbortSignal): Promise<SuggestionsLookup> {
  try {
    const res = await fetch("/api/follows/suggestions", { signal, credentials: "same-origin" });
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as { suggestions?: Suggestion[] };
    if (!Array.isArray(body?.suggestions)) return { kind: "error" };
    return { kind: "ok", suggestions: body.suggestions };
  } catch {
    return { kind: "error" };
  }
}

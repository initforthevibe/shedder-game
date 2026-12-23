import type { ReportInput } from "./rules";

// Browser calls for report and block (DEV-592). Never throws, and no server text ever reaches the
// screen: every outcome is one of a few fixed kinds. Nothing here goes to analytics or the console.

export type ModOutcome = "ok" | "limit" | "slow" | "error";

export interface BlockedRow {
  id: string;
  name: string;
  avatar: string | null;
  since: string;
}

function outcomeOf(status: number): ModOutcome {
  if (status === 409) return "limit";
  if (status === 429) return "slow";
  return "error";
}

/** POST /api/blocks. 204 whatever the id (no oracle), so "ok" means only that the request went through. */
export async function blockRequest(profileId: string): Promise<ModOutcome> {
  try {
    const res = await fetch("/api/blocks", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId }),
    });
    return res.ok ? "ok" : outcomeOf(res.status);
  } catch {
    return "error";
  }
}

/** DELETE /api/blocks/[id]. */
export async function unblockRequest(profileId: string): Promise<ModOutcome> {
  try {
    const res = await fetch(`/api/blocks/${encodeURIComponent(profileId)}`, { method: "DELETE", credentials: "same-origin" });
    return res.ok ? "ok" : outcomeOf(res.status);
  } catch {
    return "error";
  }
}

/** POST /api/reports. */
export async function reportRequest(input: Pick<ReportInput, "reportedId" | "kind" | "reason" | "note" | "roomId" | "messageText">): Promise<ModOutcome> {
  try {
    const res = await fetch("/api/reports", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return res.ok ? "ok" : outcomeOf(res.status);
  } catch {
    return "error";
  }
}

export type BlockedLookup = { kind: "ok"; blocked: BlockedRow[] } | { kind: "error" };

/** GET /api/blocks: the caller's own list. */
export async function fetchBlocked(signal?: AbortSignal): Promise<BlockedLookup> {
  try {
    const res = await fetch("/api/blocks", { signal, credentials: "same-origin" });
    if (!res.ok) return { kind: "error" };
    const body = (await res.json()) as { blocked?: BlockedRow[] };
    if (!Array.isArray(body?.blocked)) return { kind: "error" };
    return { kind: "ok", blocked: body.blocked };
  } catch {
    return { kind: "error" };
  }
}

/** The fixed line shown for a failed block, unblock or report. */
export function modNotice(outcome: ModOutcome): string | null {
  switch (outcome) {
    case "ok":
      return null;
    case "limit":
      return "You have blocked as many players as you can. Unblock someone under Account first.";
    case "slow":
      return "Slow down a little and try again in a minute.";
    default:
      return "Something went wrong. Try again.";
  }
}

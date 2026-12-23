import type { PlayerCard } from "@/lib/achievements/playerCard";

/** What the profile popup knows about a lookup: no server text ever reaches the screen. */
export type PlayerCardLookup =
  | { kind: "ok"; card: PlayerCard }
  /** 404: removed, unknown or not allowed (the server does not say which). Shown as "Removed player". */
  | { kind: "gone" }
  | { kind: "error" };

/** The table's lookup function: the live table passes one, practice passes none (it stays offline). */
export type LoadPlayerCard = (playerId: string, signal: AbortSignal) => Promise<PlayerCardLookup>;

const MEMBER_FORMAT = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", month: "long", year: "numeric" });

/** "November 2026" in Amsterdam time; an unreadable date gives an empty string. */
export function memberSinceLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : MEMBER_FORMAT.format(d);
}

export function gamesPlayedLabel(n: number): string {
  return `${n} ${n === 1 ? "game" : "games"} played`;
}

/** GET /api/players/[id]/card. Never throws: a network failure or an unexpected answer is `error`. */
export const fetchPlayerCard: LoadPlayerCard = async (playerId, signal) => {
  try {
    const res = await fetch(`/api/players/${encodeURIComponent(playerId)}/card`, { signal, credentials: "same-origin" });
    if (res.status === 404) return { kind: "gone" };
    if (!res.ok) return { kind: "error" };
    const card = (await res.json()) as PlayerCard;
    if (typeof card?.name !== "string" || typeof card.gamesPlayed !== "number" || !Array.isArray(card.achievements)) {
      return { kind: "error" };
    }
    return { kind: "ok", card };
  } catch {
    return { kind: "error" };
  }
};

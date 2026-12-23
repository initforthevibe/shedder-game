import { memberSinceLabel } from "@/lib/game/playerCardClient";
import type { HeadToHead } from "./types";

// Screen copy for followers and following (DEV-580), pure so it is tested.

export function levelLabel(level: number | null): string | null {
  return level === null ? null : `Level ${level}`;
}

/** "Played November 2026"; an unreadable date gives null. */
export function playedLabel(iso: string): string | null {
  const m = memberSinceLabel(iso);
  return m ? `Played ${m}` : null;
}

/** "Joined November 2026"; an unreadable date gives "Joined a while ago". */
export function joinedLabel(iso: string): string {
  const m = memberSinceLabel(iso);
  return m ? `Joined ${m}` : "Joined a while ago";
}

export function winRateLabel(rate: number | null): string {
  return rate === null ? "-" : `${rate}%`;
}

/** The one-line verdict of the "You vs them" card. */
export function headToHeadHeadline(h: HeadToHead, name: string): string {
  if (h.leader === "you") return "You finish ahead more often";
  if (h.leader === "them") return `${name} finishes ahead more often`;
  return "Dead even";
}

export function gamesTogetherLabel(n: number): string {
  return `${n} ${n === 1 ? "game" : "games"} together`;
}

/** Count tiles: a failed count shows a dash rather than a wrong zero. */
export function countLabel(n: number | null | undefined): string {
  return typeof n === "number" ? String(n) : "-";
}

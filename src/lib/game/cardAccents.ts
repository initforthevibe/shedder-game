import type { Rank } from "@/engine/types";

/** Special-card accent colors by rank (used by card glints and action banners). */
export const SPECIAL_ACCENT: Partial<Record<Rank, string>> = {
  "2": "#FFE034",   // yellow — reset
  "7": "#4fc3f7",   // blue — under-7
  "10": "#E8372A",  // red — burns pile
  "5": "#a78bfa",   // purple — mirror
  "8": "#34d399",   // green — skip
  "Q": "#fb923c",   // orange — reverse
  "A": "#f472b6",   // pink — nominate
  "JOKER": "#E8372A", // red — chaos
};

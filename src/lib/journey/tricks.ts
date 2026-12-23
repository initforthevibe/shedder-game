import { jokerCount, type PowerUpGrant } from "@/engine";
import type { JourneyLevel } from "./levels";
import type { JourneyProgress } from "./progress";
import type { PowerUpCounts } from "./powerUps";

export const TRICKS = {
  peek: ["Sneak Peek", "Check one of your face-down cards on your turn."],
  mulligan: ["Mulligan", "Trade up to three hand cards before locking in."],
  draws: ["Extra Draw", "Draw one more card when stuck."],
  blockers: ["Joker Blocker", "Refuse a Joker pickup."],
  startJokers: ["Starting Joker", "Start with a Joker. Counts as used if your hand changes."],
  retry: [
    "Second Chance",
    "Pick two face-down cards in order. Only a failed first flip uses the Trick and flips your backup.",
  ],
  swap: ["Second Thoughts", "Swap a hand card with a face-up card on your turn."],
  lucky: ["Lucky Draw", "On any turn of yours, take one of the top three cards. Looking counts as use."],
} as const;
export const GRANDMA_SWAP_TIP =
  "Grandma’s tip · “Got a King in hand and a 4 face up? Swap them while you can play the 4, sweetie. Save the King for later.”";

export type Trick = keyof typeof TRICKS;
export const KINDS = Object.keys(TRICKS) as Trick[];
export const challenges = {
  swap: "Force an opponent to pick up the pile.",
  lucky: "Burn a pile of 11 or more cards.",
};
export type Challenge = keyof typeof challenges;
export const isChallenge = (v: unknown): v is Challenge => v === "swap" || v === "lucky";
export const unlocks: Partial<Record<number, Trick[]>> = {
  1: ["peek"],
  2: ["mulligan"],
  3: ["draws"],
  4: ["blockers", "startJokers"],
  5: ["retry"],
};
export function ownedTricks(progress: JourneyProgress, earned: readonly Challenge[]): Trick[] {
  return [
    ...earned,
    ...Object.entries(unlocks).flatMap(([level, kinds]) => (progress[Number(level)] ? (kinds ?? []) : [])),
  ];
}
export function available(level: JourneyLevel, owned: readonly Trick[]) {
  return KINDS.filter(
    (k) => owned.includes(k) && (jokerCount(level.base) > 0 || (k !== "blockers" && k !== "startJokers")),
  );
}
export function equip(wanted: readonly Trick[], allowed: readonly Trick[]) {
  return [...new Set(wanted.filter((k) => allowed.includes(k)))].slice(0, 2);
}
export function countsFor(kinds: readonly Trick[]): PowerUpCounts {
  return {
    blockers: Number(kinds.includes("blockers")),
    draws: Number(kinds.includes("draws")),
    startJokers: Number(kinds.includes("startJokers")),
  };
}
export function trickGrant(kinds: readonly Trick[]): PowerUpGrant {
  const { blockers, draws, startJokers } = countsFor(kinds);
  return { blockers, draws, startJoker: !!startJokers };
}

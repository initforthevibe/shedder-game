import type { Card, Rank } from "@/engine/types";

export type SuitGlyph = "♠" | "♥" | "♦" | "♣";

const GLYPH: Record<string, SuitGlyph> = { S: "♠", H: "♥", D: "♦", C: "♣" };
const SUIT_NAME: Record<string, string> = { S: "spades", H: "hearts", D: "diamonds", C: "clubs" };
const RANK_NAME: Partial<Record<Rank, string>> = { J: "jack", Q: "queen", K: "king", A: "ace" };

/** Reads card.rank and card.suit only; never parses the id. */
export function cardDisplay(card: Card): {
  rank: string;
  suit: SuitGlyph | null;
  red: boolean;
  joker: boolean;
  label: string;
} {
  const joker = card.rank === "JOKER";
  if (joker) return { rank: "Joker", suit: null, red: false, joker: true, label: "Joker" };
  const rankName = RANK_NAME[card.rank] ?? card.rank;
  return {
    rank: card.rank,
    suit: GLYPH[card.suit] ?? null,
    red: card.suit === "H" || card.suit === "D",
    joker: false,
    label: `${rankName} of ${SUIT_NAME[card.suit] ?? "unknown suit"}`,
  };
}

/** Short text form: "8♦", or "Joker". */
export function cardText(card: Card): string {
  const d = cardDisplay(card);
  return d.joker ? "Joker" : `${d.rank}${d.suit ?? ""}`;
}

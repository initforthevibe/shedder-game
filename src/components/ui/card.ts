export type Suit = "♠" | "♥" | "♦" | "♣";

const SUITS: readonly string[] = ["♠", "♥", "♦", "♣"];

export type ParsedCard = { rank: string; suit: Suit; red: boolean; joker?: undefined };
export type ParsedJoker = { rank: "JOKER"; suit: null; red: false; joker: true };

/** Split a card string like "10♦" into rank, suit and colour. "JOKER" gives a joker descriptor. */
export function parseCard(card: "JOKER"): ParsedJoker;
export function parseCard(card: string): ParsedCard | ParsedJoker;
export function parseCard(card: string): ParsedCard | ParsedJoker {
  if (card === "JOKER") return { rank: "JOKER", suit: null, red: false, joker: true };
  const suit = card.slice(-1);
  const rank = card.slice(0, -1);
  if (!SUITS.includes(suit) || rank.length === 0) {
    throw new Error(`Invalid card: "${card}"`);
  }
  return { rank, suit: suit as Suit, red: suit === "♥" || suit === "♦" };
}

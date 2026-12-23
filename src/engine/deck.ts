import type { Card, Rank, RuleConfig, Suit } from "./types";
import { jokerCount } from "./powers";

const SUITS: Suit[] = ["S", "H", "D", "C"];
const DECK_RANKS: Rank[] = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];

export function buildDeck(config: RuleConfig): Card[] {
  const cards: Card[] = [];
  const removed = config.removedRanks ?? [];
  for (let d = 0; d < config.deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of DECK_RANKS) {
        if (removed.includes(rank)) continue;
        cards.push({ id: `${d}-${suit}-${rank}`, rank, suit });
      }
    }
  }
  // The jokers go on top of the decks: as many as the ruleset says (0 to 8). Ids stay unique.
  for (let j = 0; j < jokerCount(config); j++) {
    cards.push({ id: `${Math.floor(j / 2)}-X-JOKER-${j % 2}`, rank: "JOKER", suit: "X" });
  }
  return cards;
}

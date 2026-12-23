import { naturalValue, legalActions, type Action, type Card, type GameState } from "@/engine";
import { botMove, type BotOptions } from "./botMove";

// Suits and hand order do not affect legality. Preserve pile order and
// distinguish positions before and after a draw or a blind flip.
function position(s: GameState): string {
  const ranks = (cards: Card[]) => cards.map((c) => c.rank).sort();
  return JSON.stringify([
    s.drawPile.length, s.activeSeat, s.direction, s.mustAnswerNomination, s.pile.map((c) => c.rank),
    s.seats.map((p) => [ranks(p.hand), ranks(p.faceUp), p.hole.length]),
  ]);
}

/** One history per deal. Count committed turns only, never cancelled bot timers. */
export function createBotPolicy(history?: [string, number][]) {
  const visits = new Map<string, number>(history);
  function remember(s: GameState, action: Action) {
    if (s.phase !== "turn") return;
    if (action.type !== "playCards" && action.type !== "pickUpPile") return;
    if (action.seat === 0) return;
    const key = position(s);
    visits.set(key, (visits.get(key) ?? 0) + 1);
  }

  function choose(s: GameState, seat: number, options: BotOptions): Action | null {
    const usual = botMove(s, seat, options);
    if (usual?.type !== "playCards") return usual;
    const repeats = visits.get(position(s)) ?? 0;
    if (!repeats) return usual;

    const player = s.seats[seat];
    const legal = legalActions(s, player.playerId);
    const zone = player.hand.length ? player.hand : player.faceUp;
    // Take a recurring pile instead of feeding it back. On an empty pile
    // or further repeats, rotate through other ranks and split sets.
    const groups = new Map<string, string[]>();
    for (const card of [...zone].sort((a, b) => naturalValue(a.rank) - naturalValue(b.rank))) {
      if (!legal.playableCardIds.includes(card.id)) continue;
      if (card.rank === "JOKER" && groups.has(card.rank)) continue;
      const group = groups.get(card.rank) ?? [];
      group.push(card.id);
      groups.set(card.rank, group);
    }
    const choices: Action[] = [];
    for (const cardIds of groups.values()) {
      if (!cardIds.includes(usual.cardIds[0]) || cardIds.length !== usual.cardIds.length) {
        choices.push({ type: "playCards", seat, cardIds });
      }
    }
    if (usual.cardIds.length > 1) choices.push({ type: "playCards", seat, cardIds: [usual.cardIds[0]] });
    if (legal.canPickUp) choices.unshift({ type: "pickUpPile", seat });
    return choices.length ? choices[(repeats - 1) % choices.length] : usual;
  }
  return { choose, remember, history: () => Array.from(visits.entries()) };
}

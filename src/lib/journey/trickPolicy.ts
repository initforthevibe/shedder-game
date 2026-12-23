import { canPlayRank, answersNomination, legalActions, TAX_ORDER, type Card } from "@/engine";
import { trickOptions, type StoryState, type TrickMove } from "./trickPlay";
import type { Trick } from "./tricks";

/** Reference policy sees only the hand, tableau, public pile and cards actually revealed by Tricks. */
export function chooseTrick(s: StoryState, equipped: readonly Trick[]): TrickMove | null {
  const o = trickOptions(s, equipped);
  const playable = (c: Card) =>
    canPlayRank(c.rank, s.pile, s.config) && (!s.mustAnswerNomination || answersNomination(c.rank, s.config));
  const strength = (c: Card) => TAX_ORDER.indexOf(c.rank);
  if (o.choices.length) {
    const score = (c: Card) => strength(c) + (playable(c) ? 0 : 20);
    const best = o.choices.reduce((a, b) => (score(a) <= score(b) ? a : b));
    return { kind: "choose", index: o.choices.indexOf(best) };
  }
  if (o.mulligan) {
    const ids = o.hand
      .filter((c) => strength(c) >= 9)
      .slice(0, Math.min(3, o.deck))
      .map((c) => c.id);
    if (ids.length) return { kind: "mulligan", ids };
  }
  if (o.lucky) return { kind: "lucky" };
  if (o.swap && !legalActions(s, "you").playableCardIds.length) {
    const up = o.up.find(playable);
    if (up) return { kind: "swap", up: up.id, hand: o.hand.reduce((a, b) => (strength(a) > strength(b) ? a : b)).id };
  }
  if (!o.hand.length && !o.up.length && s.pile.length && o.holes > 1) {
    if (o.peek) return { kind: "peek", index: 0 };
    if (o.retry) {
      const first = preferredFlip(s);
      return { kind: "retry", first, second: first === 0 ? 1 : 0 };
    }
  }
  return null;
}
export function preferredFlip(s: StoryState) {
  const { known, holes } = trickOptions(s, []);
  if (!known || holes < 2) return 0;
  const rank = known.card.rank;
  return canPlayRank(rank, s.pile, s.config) && (!s.mustAnswerNomination || answersNomination(rank, s.config))
    ? known.index
    : known.index === 0
      ? 1
      : 0;
}

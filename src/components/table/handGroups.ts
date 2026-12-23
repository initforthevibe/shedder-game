import type { Card, Rank } from "@/engine/types";

export interface HandStack {
  /** The rank, or the card id for a joker (jokers never group). */
  key: string;
  rank: Rank;
  cards: Card[];
}

/** Hands this big get the rank jump bar. */
export const JUMP_BAR_MIN_CARDS = 16;

/** Collapse an already-sorted hand: one stack per rank in order of first appearance; each joker alone. */
export function groupHand(cards: Card[]): HandStack[] {
  const stacks: HandStack[] = [];
  const byRank = new Map<Rank, HandStack>();
  for (const card of cards) {
    if (card.rank === "JOKER") {
      stacks.push({ key: card.id, rank: card.rank, cards: [card] });
      continue;
    }
    const existing = byRank.get(card.rank);
    if (existing) {
      existing.cards.push(card);
    } else {
      const stack: HandStack = { key: card.rank, rank: card.rank, cards: [card] };
      byRank.set(card.rank, stack);
      stacks.push(stack);
    }
  }
  return stacks;
}

/** Ids of the stack's cards that are in `selected`, in stack order. */
export function stackPicked(stack: HandStack, selected: string[]): string[] {
  const chosen = new Set(selected);
  return stack.cards.filter((c) => chosen.has(c.id)).map((c) => c.id);
}

/**
 * Tap on a stack: if any of its cards is selected, remove all of them; otherwise keep the selected
 * cards of the same rank that are NOT in the hand (table cards) and add every card of the stack.
 */
export function toggleStack(selected: string[], stack: HandStack, pool: Card[], handIds: string[]): string[] {
  const inStack = new Set(stack.cards.map((c) => c.id));
  if (selected.some((id) => inStack.has(id))) return selected.filter((id) => !inStack.has(id));
  const inHand = new Set(handIds);
  const keptTable = selected.filter(
    (id) => !inStack.has(id) && !inHand.has(id) && pool.find((c) => c.id === id)?.rank === stack.rank,
  );
  return [...keptTable, ...stack.cards.map((c) => c.id)];
}

/** Chooser: keep everything selected outside the stack, and exactly the first `count` cards of the stack (clamped to 1..stack size). */
export function pickFromStack(selected: string[], stack: HandStack, count: number): string[] {
  const inStack = new Set(stack.cards.map((c) => c.id));
  const n = Math.max(1, Math.min(stack.cards.length, count));
  return [...selected.filter((id) => !inStack.has(id)), ...stack.cards.slice(0, n).map((c) => c.id)];
}

/** The stack the chooser acts on: the only stack with a selected card, when it holds 2+ cards; else null. */
export function chooserStack(stacks: HandStack[], selected: string[]): HandStack | null {
  const withPicks = stacks.filter((s) => stackPicked(s, selected).length > 0);
  if (withPicks.length !== 1) return null;
  return withPicks[0].cards.length >= 2 ? withPicks[0] : null;
}

/** Chooser labels for a stack of n cards: n=2 gives ["1","all"]; n=4 gives ["1","2","3","all"]. */
export function chooserOptions(size: number): { count: number; label: string }[] {
  if (size < 2) return [];
  const out: { count: number; label: string }[] = [];
  for (let n = 1; n < size; n++) out.push({ count: n, label: String(n) });
  out.push({ count: size, label: "all" });
  return out;
}

/** Jump bar: one entry per rank in display order with the index of its first card. */
export function jumpTargets(cards: Card[]): { rank: Rank; index: number }[] {
  const out: { rank: Rank; index: number }[] = [];
  const seen = new Set<Rank>();
  cards.forEach((card, index) => {
    if (seen.has(card.rank)) return;
    seen.add(card.rank);
    out.push({ rank: card.rank, index });
  });
  return out;
}

/** scrollLeft that brings card `index` to the left edge (minus `lead`, room for the left fade), clamped to 0..maxScroll. */
export function jumpScrollLeft(index: number, step: number, maxScroll: number, lead = 0): number {
  return Math.max(0, Math.min(maxScroll, index * step - lead));
}

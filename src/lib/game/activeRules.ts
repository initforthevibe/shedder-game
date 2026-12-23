import { DEFAULT_RANK, POWER_IDS, jokerCount, powersOf, type PowerId, type PowerMap, type Rank, type RuleConfig } from "@/engine";
import { CARD_RULES, type CardRule } from "@/../content/rules";
import { stealingOf } from "./customRuleset";

/** Each power's text when the cards it names are not the default ones (rank-neutral, card-specific). */
function movedRule(rule: CardRule, id: PowerId, at: Rank, powers: PowerMap): CardRule {
  // The default texts name the default cards (2, 5, 7, 10, Queens, Aces) and each other: keep them
  // only on a table whose core cards sit where they say and whose other powers are default or off.
  const textsHold =
    powers.reset === "2" && powers.mirror === "5" && powers.under === "7" && powers.burn === "10" &&
    POWER_IDS.every((p) => powers[p] === undefined || powers[p] === DEFAULT_RANK[p]);
  if (textsHold) return { ...rule, rank: at, card: at };
  const answers = [powers.reset, powers.mirror, powers.nominate].filter(Boolean).join(", ");
  const text: Record<PowerId, { effect: string; playsOn: string }> = {
    reset: { effect: rule.effect, playsOn: rule.playsOn },
    mirror: { effect: `Copies the card beneath it. The pile counts as whatever the ${at} is sitting on.`, playsOn: rule.playsOn },
    under: { effect: `The next player must play a ${at} or lower, or a wild card.`, playsOn: rule.playsOn },
    burn: {
      effect: rule.effect,
      playsOn: "Anything",
    },
    skip: { effect: rule.effect, playsOn: rule.playsOn },
    reverse: { effect: "Flips the direction of play. Two cancel out, three flip it again.", playsOn: rule.playsOn },
    nominate: {
      effect: `Point at ANY player. They must answer with ${answers ? `a ${answers}` : "a nominate card"} or a Joker, or eat the whole pile.`,
      playsOn: rule.playsOn,
    },
  };
  return { ...rule, rank: at, card: at, effect: text[id].effect, playsOn: text[id].playsOn, details: [] };
}

/** "No Aces in this deck" (or "No Aces or Kings ..."), or null for a full deck. */
export function deckNoteFor(config: Pick<RuleConfig, "removedRanks">): string | null {
  const removed = config.removedRanks ?? [];
  if (removed.length === 0) return null;
  const names: Record<string, string> = { A: "Aces", K: "Kings", Q: "Queens", J: "Jacks" };
  const list = removed.map((r) => names[r] ?? `${r}s`);
  const text = list.length === 1 ? list[0] : `${list.slice(0, -1).join(", ")} or ${list[list.length - 1]}`;
  return `No ${text} in this deck`;
}

/**
 * The table's special cards, in the rules page's order: each power with the card that carries it
 * at this table (the rule text is the power's; `rank` and `card` say where it sits), then the
 * joker when the table has jokers.
 */
export function activeRulesFor(config: RuleConfig): {
  cards: CardRule[];
  extras: { name: string; effect: string }[];
  /** Set when ranks are out of the deck (journey level 1): "No Aces in this deck". */
  deckNote: string | null;
} {
  const powers = powersOf(config);
  const cards: CardRule[] = [];
  for (const rule of CARD_RULES) {
    if (rule.rank === "JOKER") {
      if (jokerCount(config) > 0) cards.push(rule);
      continue;
    }
    const id = POWER_IDS.find((p) => DEFAULT_RANK[p] === rule.rank);
    const at = id ? powers[id] : undefined;
    if (id && at) cards.push(movedRule(rule, id, at, powers));
  }
  const extras: { name: string; effect: string }[] = [];
  const skipAt = powersOf(config).skip;
  if (stealingOf(config.cards)) {
    const answer = config.cards.counterEight && skipAt ? `; answer a skip with your own ${skipAt}s` : "";
    extras.push({ name: "Stealing", effect: `Four of a kind out of turn burns the pile and takes the turn${answer}` });
  }
  if (config.prison.noSafetyNet) extras.push({ name: "No safety net", effect: "Any card is playable — an illegal play eats the pile." });
  if (config.prison.slap) extras.push({ name: "Slap the pile", effect: "Slap on a burn; slowest draws a penalty." });
  if (config.prison.reverseOnDoubles) extras.push({ name: "Reverse on doubles", effect: "A pair flips direction." });
  if (config.prison.losersTax) extras.push({ name: "Stupid tax", effect: "Next game, the winner steals a card from the Shithead and gives one back." });
  return { cards, extras, deckNote: deckNoteFor(config) };
}

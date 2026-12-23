import type { RuleConfig } from "@/engine";
import { activeRulesFor } from "@/lib/game/activeRules";

/**
 * The practice tour: four short cards before the first practice game on a device (spec:
 * first-time tips, "Tour"). The last card lists only the special cards this table plays with.
 */
export interface TourCard {
  title: string;
  body: string;
  /** Labelled rows under the body: your three card rows, or this table's special cards. */
  rows?: { label: string; text: string }[];
}

export function tourCards(config: RuleConfig): TourCard[] {
  const { cards: powers, deckNote } = activeRulesFor(config);
  return [
    {
      title: "The goal",
      body: "Get rid of all your cards. The last player still holding cards is the Shithead.",
    },
    {
      title: "Your cards",
      body: "You play them in this order:",
      rows: [
        { label: "Hand", text: "Only you see these. Play them first, and draw back up to 3 while the deck lasts." },
        { label: "Face-up", text: "Three on the table, for everyone to see. Next, once your hand is empty." },
        { label: "Face-down", text: "Three hidden under them. Last, played blind." },
      ],
    },
    {
      title: "A turn",
      body: "Play a card the same or higher than the pile, or pick the whole pile up. Several cards of one rank go down together.",
    },
    {
      title: "Special cards",
      body: "Some cards have powers. At this table:",
      rows: [
        ...powers.map((r) => ({ label: r.card, text: r.name })),
        ...(deckNote ? [{ label: "Deck", text: deckNote }] : []),
      ],
    },
  ];
}

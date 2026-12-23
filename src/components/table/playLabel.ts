import type { Card } from "@/engine/types";
import { cardText } from "./cardDisplay";

/** Label for the play button: "Play", "Play 9♦", "Play 7 ×3", "Play Joker". */
export function playLabel(selected: Card[]): string {
  if (selected.length === 0) return "Play";
  if (selected.length === 1) return `Play ${cardText(selected[0])}`;
  const first = selected[0];
  if (selected.every((c) => c.rank === first.rank)) {
    const name = first.rank === "JOKER" ? "Joker" : first.rank;
    return `Play ${name} ×${selected.length}`;
  }
  return `Play ${selected.length} cards`;
}

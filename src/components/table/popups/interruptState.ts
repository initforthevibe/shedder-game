import type { GameView } from "@/engine/view";
import type { LegalActions } from "@/engine/legal";
import { jokerVictimSeat } from "./jokerVictim";

/**
 * Identity of the interrupt that needs YOUR action right now (you can slap, you can counter a
 * joker, you are the nominator), or null. It changes whenever a new such moment starts (a new
 * window, a longer joker chain), so a stage can react to the change (close a sheet) without
 * effects.
 */
export function actInterruptKey(view: GameView, legal: LegalActions): string | null {
  const it = view.interrupt;
  if (!it) return null;
  if (view.phase === "slapWindow" && it.kind === "slap" && legal.canSlap) return `slap:${it.deadline}`;
  if (view.phase === "jokerStandoff" && it.kind === "joker" && legal.counterJokerCardIds.length > 0) {
    return `joker:${it.deadline}:${it.chain.length}`;
  }
  if (view.phase === "aceNomination" && it.kind === "nomination" && legal.nominationTargets.length > 0) {
    return `nomination:${it.deadline}`;
  }
  return null;
}

/**
 * What a screen reader hears when an interrupt pop-up appears. `assertive` is for the ones
 * that need you (announced as an alert); the rest are polite. Null when there is no pop-up.
 */
export function interruptAnnouncement(
  view: GameView,
  legal: LegalActions,
  nameOf: (seat: number) => string,
): { text: string; assertive: boolean } | null {
  const it = view.interrupt;
  if (!it) return null;
  const act = actInterruptKey(view, legal) !== null;
  if (view.phase === "slapWindow" && it.kind === "slap") {
    return act
      ? { text: "Slap the pile! Press the Slap button.", assertive: true }
      : { text: "Slap window is open.", assertive: false };
  }
  if (view.phase === "jokerStandoff" && it.kind === "joker") {
    const victim = jokerVictimSeat(view, it.chain);
    const eats = victim === view.youSeat ? "You eat the pile" : `${nameOf(victim)} eats the pile`;
    const base = `Joker stand-off. ${nameOf(it.chain[0])} threw a joker. ${eats} unless someone counters.`;
    return act
      ? { text: `${base} You can counter with a joker.`, assertive: true }
      : { text: base, assertive: false };
  }
  if (view.phase === "aceNomination" && it.kind === "nomination") {
    return act
      ? { text: "Pick who answers the ace.", assertive: true }
      : { text: `${nameOf(it.nominator)} is picking who answers the ace.`, assertive: false };
  }
  return null;
}

/** The note shown when a sheet key is tapped while a pop-up that needs you is up. */
export const SHEET_BLOCKED_NOTE = "Answer the pop-up first";

/** How long that note stays up. */
export const SHEET_BLOCKED_NOTE_MS = 1800;

/**
 * What to tell a player whose tap on a sheet key (chat, menu) is ignored: the note when a
 * pop-up that needs them is up, else null (the sheet just opens, or it is a close).
 */
export function sheetBlockedNote(opening: boolean, actKey: string | null): string | null {
  return opening && actKey !== null ? SHEET_BLOCKED_NOTE : null;
}

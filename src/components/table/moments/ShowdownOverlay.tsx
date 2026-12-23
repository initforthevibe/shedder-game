"use client";

import { useEffect } from "react";
import type { Card } from "@/engine/types";
import { Burst } from "@/components/ui/Burst";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { Stamp } from "@/components/ui/Stamp";
import { playDrumRoll, playPartyBlower, playMomentSound, playWrongCard, slamAllowed, warmMomentSound, warmPartyBlower, warmWrongCard } from "@/lib/game/sound";
import type { SeatPosition } from "../seatLayout";
import { faceString } from "../parts-helpers";
import { useTableSizes } from "../tableSizesContext";
import { showdownPayoff } from "@/lib/game/momentSounds";
import { useCleanCopy } from "@/lib/copy/useCleanCopy";
import { SHOWDOWN_SUSPENSE_MS, showdownText, type ShowdownResult } from "./showdown";

export type ShowdownPhase = "suspense" | "payoff";

export type ShowdownView = {
  /** "you" or the flipper's name. */
  who: string;
  card: Card;
  result: ShowdownResult;
  /** Where the flipper sits, for the card that drops toward them when they eat. */
  position: SeatPosition;
  phase: ShowdownPhase;
  /** Your own successful flip: plays the party blower at the pay-off (`showdownParty`). Watchers hear nothing there. */
  party?: boolean;
  /** The flipper went out first: only then may the party sound be the crowd cheer. */
  winner?: boolean;
};

const DROP: Record<SeatPosition, string> = {
  bottom: "[--ft-dx:0px] [--ft-dy:150px]",
  across: "[--ft-dx:0px] [--ft-dy:-150px]",
  left: "[--ft-dx:-150px] [--ft-dy:0px]",
  right: "[--ft-dx:150px] [--ft-dy:0px]",
};

/**
 * The last mystery card showdown, drawn over the felt: it dims, a face-down purple card grows
 * to the centre and wobbles while a drum roll builds (suspense), then the card shows its face
 * with the pay-off. Fills its `relative` parent (the felt's moment layer), never reaches the
 * hand row, action bar or status line, and takes no taps. The sounds start with the phases
 * (silent when sound is off or the browser has not allowed audio). Under reduced motion there
 * is no zoom, wobble or drop: card and text just appear and hold for the same times. The
 * screen-reader side is `ShowdownAnnouncer`.
 */
export function Showdown({ who, card, result, position, phase, party = false, winner = false }: ShowdownView) {
  const { showdown } = useTableSizes();
  const clean = useCleanCopy();
  useEffect(() => {
    if (phase === "suspense") {
      // the supplied sound file loads during the build-up, so it is ready for the pay-off
      void warmMomentSound("slam");
      if (result === "eat") warmWrongCard();
      if (result === "out" && party) warmPartyBlower();
      return playDrumRoll(SHOWDOWN_SUSPENSE_MS);
    }
    // The reveal: the table slam on every device, then the outcome sound 0.3 s later (wrong card
    // for everyone on "eat"; the party blower on the flipper's own device on "out", watchers hear
    // just the slam). The slam replaces the tap an "out" flip got here before; with the slam not
    // allowed (only Reminders on) the outcome starts at once. All read from `showdownPayoff`.
    const p = showdownPayoff(result, party, slamAllowed());
    if (p.slam) playMomentSound("slam");
    const delayS = p.outcomeDelayMs / 1000;
    if (p.outcome === "wrongCard") playWrongCard(delayS);
    else if (p.outcome === "partyBlower") playPartyBlower(delayS, winner);
  }, [phase, result, party, winner]);

  const payoff = phase === "payoff";
  const out = result === "out";
  return (
    <div
      aria-hidden
      data-testid="showdown"
      data-phase={phase}
      data-result={result}
      className="ft-sd-dim pointer-events-none absolute inset-0 z-[7] flex flex-col items-center justify-center gap-2 overflow-hidden rounded-[inherit] bg-ft-ink/40 px-3"
    >
      <span className={`ft-sd-pulse ${showdown.pill} truncate rounded-full border-[3px] border-ft-ink bg-ft-cream px-3.5 py-0.5 font-ft-display text-ft-ink shadow-[2px_2px_0_#1a1340]`}>
        {showdownText(who, null, clean)}
      </span>
      <div className={`relative flex ${showdown.box} items-center justify-center`}>
        {payoff && out && (
          <div className={`absolute left-1/2 top-1/2 ${showdown.burst} -translate-x-1/2 -translate-y-1/2 [--ft-burst:#f9c22e]`}>
            <Burst className={`${showdown.burstFill} ${showdown.burstText}`}>Out!</Burst>
          </div>
        )}
        {!payoff ? (
          <div className="ft-sd-grow">
            <div className="ft-sd-wobble">
              <PlayingCard card="K" faceDown back="red" size={showdown.card} decorative />
            </div>
          </div>
        ) : (
          <div className={`relative ${out ? "" : `ft-sd-drop ${DROP[position]}`}`}>
            <div className="ft-sd-flip">
              <PlayingCard card={faceString(card)} size={showdown.card} decorative />
            </div>
          </div>
        )}
      </div>
      <div className="min-h-[52px]">
        {payoff && (
          <div className="ft-sd-stamp max-w-full">
            <Stamp tone={out ? "gold" : "teal"} className={`${showdown.stamp} whitespace-normal! text-center ${out ? "" : "bg-ft-red! text-white!"}`}>
              {showdownText(who, result, clean)}
            </Stamp>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Screen-reader side of the showdown. Polite at the start ("<name>'s last card"), assertive at
 * the pay-off. Keep it outside the stage's `inert` subtree. Always mounted; text only while
 * the showdown lasts.
 */
export function ShowdownAnnouncer({ view }: { view: Pick<ShowdownView, "who" | "result" | "phase"> | null }) {
  const clean = useCleanCopy();
  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {view && view.phase === "suspense" ? showdownText(view.who, null, clean) : ""}
      </p>
      <p role="alert" aria-live="assertive" className="sr-only">
        {view && view.phase === "payoff" ? showdownText(view.who, view.result, clean) : ""}
      </p>
    </>
  );
}

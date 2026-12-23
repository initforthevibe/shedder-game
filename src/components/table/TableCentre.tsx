"use client";

import type { Card, RuleConfig } from "@/engine/types";
import { effectiveTop } from "@/engine/cards";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { cardDisplay, cardText } from "./cardDisplay";
import { BurnTag, type BurnCentre } from "./moments/BurnOverlay";
import { CountChip } from "./parts";
import { faceString } from "./parts-helpers";
import { useTableSizes } from "./tableSizesContext";
import type { PileDrop } from "./useFeltDrag";

/* `md` only on screens at least 720px tall AND 375px wide (see parts.tsx); `sm` otherwise. */
const SHORT = "[@media(min-height:720px)_and_(min-width:375px)]:hidden";
const TALL = "hidden [@media(min-height:720px)_and_(min-width:375px)]:block";

/**
 * A centre card: `sm`, or `md` on tall, wide-enough screens (phone); one fixed size on desktop
 * (`md`, or `xl` on a large desktop). Decorative (the region carries the name).
 */
export function CentreCard({ card, faceDown = false }: { card: string; faceDown?: boolean }) {
  const { centre } = useTableSizes();
  if (centre.card) return <PlayingCard card={card} faceDown={faceDown} back="red" size={centre.card} decorative />;
  return (
    <>
      <PlayingCard card={card} faceDown={faceDown} back="red" size="sm" decorative className={SHORT} />
      <PlayingCard card={card} faceDown={faceDown} back="red" size="md" decorative className={TALL} />
    </>
  );
}

function EmptySlot() {
  const { centre } = useTableSizes();
  return <span className={`block ${centre.emptySlot} rounded-[9px] border-[3px] border-dashed border-ft-text/30`} />;
}

function Label({ children }: { children: React.ReactNode }) {
  const { centre } = useTableSizes();
  return (
    <span
      aria-hidden
      className={`${centre.label} font-extrabold uppercase leading-none tracking-[0.08em] text-ft-text/75 [@media(max-height:600px)]:hidden`}
    >
      {children}
    </span>
  );
}


/**
 * The pile during a burn moment: the top cards fanned out (at least three, four for a four of a kind)
 * so every card that caused the burn can be seen, each of those ringed in gold. Over the last
 * BURN_AWAY_MS the whole fan burns away. Decorative (the region carries the label).
 */
function BurnFan({ pile, burn }: { pile: Card[]; burn: BurnCentre }) {
  const { burn: sizes } = useTableSizes();
  const lit = new Set(burn.highlightIds);
  const shown = pile.slice(-Math.max(3, burn.highlightIds.length));
  const mid = (shown.length - 1) / 2;
  const top = pile[pile.length - 1];
  return (
    <span aria-hidden className={`relative block ${burn.phase === "burning" ? "ft-burn-away" : ""}`}>
      {/* The top card keeps the pile's size in the layout; the fan is drawn over it. */}
      <span className="invisible block">
        <CentreCard card={faceString(top)} />
      </span>
      {shown.map((c, i) => (
        <span
          key={c.id}
          data-burn-lit={lit.has(c.id) || undefined}
          className={`absolute left-0 top-0 rounded-[9px] ${lit.has(c.id) ? "ft-burn-ring" : ""}`}
          style={{ transform: `translateX(${(i - mid) * sizes.fanStep}px) rotate(${(i - mid) * 5}deg)` }}
        >
          <CentreCard card={faceString(c)} />
        </span>
      ))}
      <CountChip count={pile.length} />
    </span>
  );
}

export function TableCentre({
  drawCount,
  pile,
  burnedCount,
  burnFlash,
  direction,
  config,
  drop,
  burn,
  landing,
}: {
  /** Card ids whose flight is still landing (card flight): drawn invisible on the pile until the ghost arrives. */
  landing?: ReadonlySet<string>;
  /** A burn moment is running: the pile is drawn as a fan with the causing cards ringed (BurnFan). */
  burn?: BurnCentre | null;
  config: RuleConfig;
  drawCount: number;
  pile: Card[];
  burnedCount: number;
  burnFlash: boolean;
  direction: 1 | -1;
  /** Desktop drag-to-play: the pile is the drop target (a ring while a drag runs, brighter when over it). */
  drop?: PileDrop;
}) {
  const { centre } = useTableSizes();
  const top = pile.length > 0 ? pile[pile.length - 1] : null;
  const under = pile.slice(-3, -1);
  // See-through cards (a mirror 5): the pile plays as the card beneath, read through the
  // engine's effectiveTop. null with cards on the pile means only see-through cards: anything goes.
  const eff = top ? effectiveTop(pile, config) : null;
  const seeThrough = top !== null && eff !== top.rank;
  const playsAs = seeThrough ? ([...pile].reverse().find((c) => c.rank === eff) ?? null) : null;
  const pileLabel = top
    ? `Pile, ${pile.length} ${pile.length === 1 ? "card" : "cards"}, top card ${cardDisplay(top).label}` +
      (seeThrough ? `, plays as ${playsAs ? cardDisplay(playsAs).label : "anything"}` : "")
    : "Pile, empty";
  const deckLabel = drawCount > 0 ? `Deck, ${drawCount} ${drawCount === 1 ? "card" : "cards"}` : "Deck, empty";
  const clockwise = direction === 1;

  return (
    <div className={`flex flex-col items-center ${centre.outerGap}`}>
      <div data-lane-anchor className={`flex items-start ${centre.rowGap}`}>
        {/* Deck */}
        <div className="flex flex-col items-center gap-1.5">
          <div role="img" aria-label={deckLabel} className="relative">
            {drawCount > 0 ? (
              <>
                {drawCount > 2 && (
                  <span aria-hidden className="absolute left-1 top-1">
                    <CentreCard card="2♠" faceDown />
                  </span>
                )}
                {drawCount > 1 && (
                  <span aria-hidden className="absolute left-0.5 top-0.5">
                    <CentreCard card="2♠" faceDown />
                  </span>
                )}
                <span aria-hidden className="relative block">
                  <CentreCard card="2♠" faceDown />
                </span>
                <CountChip count={drawCount} />
              </>
            ) : (
              <EmptySlot />
            )}
          </div>
          <Label>Deck</Label>
        </div>

        {/* Pile */}
        <div className="flex flex-col items-center gap-1.5">
          <div ref={drop?.setEl} data-pile data-tip-target="pile" role="img" aria-label={pileLabel} className="relative mx-2.5">
            {drop?.active && (
              <span
                aria-hidden
                data-drop-ring={drop.over ? "over" : "idle"}
                className={`pointer-events-none absolute -inset-3 z-[5] rounded-2xl border-[3px] border-dashed border-ft-gold ${drop.over ? "bg-ft-gold/25" : "bg-ft-gold/5"}`}
              >
                {/* Below the ring, clear of the dragged card that sits on the pile. */}
                <span className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-ft-ink bg-ft-gold px-2 text-[11px] font-extrabold uppercase leading-[18px] tracking-[0.06em] text-ft-ink shadow-[2px_2px_0_#1a1340]">
                  Drop here
                </span>
              </span>
            )}
            {/* The keyframe carries the colour; under reduced motion (animations off on the
                felt page) a static red tint and outline show for the flash instead. */}
            {burnFlash && (
              <span
                aria-hidden
                className="ft-burn-flash pointer-events-none absolute -inset-2 z-[4] rounded-xl motion-reduce:border-[3px] motion-reduce:border-ft-red motion-reduce:bg-ft-red/30"
              />
            )}
            {top && burn ? (
              <BurnFan pile={pile} burn={burn} />
            ) : top ? (
              <>
                {under.map((c, i) => (
                  <span
                    key={c.id}
                    aria-hidden
                    className={`absolute left-0 top-0 ${centre.under[under.length === 1 ? 1 : i]} ${landing?.has(c.id) ? "invisible" : ""}`}
                  >
                    <CentreCard card={faceString(c)} />
                  </span>
                ))}
                <span aria-hidden className={`relative block ${landing?.has(top.id) ? "invisible" : ""}`}>
                  <CentreCard card={faceString(top)} />
                </span>
                <CountChip count={pile.length} />
                {seeThrough && (
                  <span
                    aria-hidden
                    className="absolute bottom-1 left-1/2 z-[3] flex -translate-x-1/2 flex-col items-center whitespace-nowrap rounded-lg border-2 border-ft-ink bg-ft-cream px-1.5 pb-0.5 pt-px leading-none text-ft-ink shadow-[2px_2px_0_#1a1340]"
                  >
                    <span className={`${centre.seeThroughLabel} font-extrabold uppercase tracking-[0.04em]`}>plays as</span>
                    <span
                      className={`font-ft-display ${centre.seeThroughValue} ${playsAs && cardDisplay(playsAs).red ? "text-ft-red" : ""}`}
                    >
                      {playsAs ? cardText(playsAs) : "anything"}
                    </span>
                  </span>
                )}
              </>
            ) : (
              <EmptySlot />
            )}
          </div>
          <Label>Pile</Label>
        </div>
      </div>

      <div className="relative flex items-center gap-1.5">
        {burn && (
          // Over the Burned / direction row, under the cards: the cause and who (BurnTag). It covers that row
          // for the moment; its own cream fill keeps it readable.
          <span className="absolute inset-x-0 -top-1 z-[7] flex justify-center">
            <BurnTag key={burn.key} tag={burn.tag} who={burn.who} cause={burn.cause} />
          </span>
        )}
        <span className={`rounded-full border-[2.5px] border-ft-ink bg-ft-felt/80 ${centre.burned} font-extrabold text-ft-text/80`}>
          Burned <b className={`ml-0.5 font-ft-display ${centre.burnedNum} font-normal text-ft-text`}>{burnedCount}</b>
        </span>
        <span
          role="img"
          aria-label={clockwise ? "Clockwise" : "Counter-clockwise"}
          title={clockwise ? "Clockwise" : "Counter-clockwise"}
          className={`grid ${centre.dirBox} place-items-center rounded-full border-[2.5px] border-ft-ink bg-ft-felt/80`}
        >
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            width={centre.dirPx}
            height={centre.dirPx}
            className={clockwise ? "" : "-scale-x-100"}
          >
            <g fill="none" stroke="#f0e9ff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
              <path d="M21 3v5h-5" />
            </g>
          </svg>
        </span>
      </div>
    </div>
  );
}

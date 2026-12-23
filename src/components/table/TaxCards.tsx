"use client";

import type { Card } from "@/engine/types";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { cardDisplay } from "./cardDisplay";
import { faceString } from "./parts-helpers";
import type { TaxPick } from "./taxPick";
import { useTableSizes } from "./tableSizesContext";

/**
 * One table card as a stupid-tax button. The button is 44x44 (taller on tall phones); the
 * card art inside is `xs` (or `sm` on tall phones). Desktop: 52x72 with `sm` art, or 64x96 with `md`. A picked card is ringed: red for the
 * card you take, teal for the card you give. `card` is null for a face-down card, which is
 * drawn as a purple back and named "Face-down card 1 of 3".
 */
function TaxCardButton({
  card,
  label,
  ring,
  onClick,
}: {
  card: Card | null;
  label: string;
  ring: "take" | "give" | null;
  onClick: () => void;
}) {
  const { tax } = useTableSizes();
  const face = card ? faceString(card) : "2♠";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={ring !== null}
      onClick={onClick}
      className={`relative grid ${tax.btn} flex-none cursor-pointer appearance-none place-items-center border-0 bg-transparent p-0 outline-none motion-safe:transition-transform motion-safe:hover:-translate-y-0.5 focus-visible:rounded-[9px] focus-visible:shadow-[0_0_0_3px_#1a1340,0_0_0_6px_#f6eed6]`}
    >
      <PlayingCard card={face} size={tax.art} faceDown={card === null} back="red" decorative />
      {ring && (
        <span
          aria-hidden
          data-tax-ring={ring}
          className={`pointer-events-none absolute inset-0 m-auto ${tax.ring} rounded-[9px] border-[3px] shadow-[0_0_0_2px_#f6eed6] ${
            ring === "take" ? "border-ft-red" : "border-ft-teal"
          }`}
        />
      )}
    </button>
  );
}

/**
 * A player's table cards as two rows of buttons: face-up cards on top, face-down cards
 * under them. Face-up cards are addressed by their index in `faceUp`, face-down ones by slot
 * (0 to holeCount - 1), the same indexes the engine's stupidTaxSwap uses.
 */
function TableCardRows({
  faceUp,
  holeCount,
  who,
  picked,
  ring,
  onPick,
}: {
  faceUp: Card[];
  holeCount: number;
  /** For the group names: "Anna's" or "Your". */
  who: string;
  picked: { zone: "faceUp" | "hole"; index: number } | null;
  ring: "take" | "give";
  onPick: (zone: "faceUp" | "hole", index: number) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      {faceUp.length > 0 && (
        <div role="group" aria-label={`${who} face-up cards`} className="flex flex-wrap justify-center">
          {faceUp.map((card, i) => (
            <TaxCardButton
              key={card.id}
              card={card}
              label={cardDisplay(card).label}
              ring={picked?.zone === "faceUp" && picked.index === i ? ring : null}
              onClick={() => onPick("faceUp", i)}
            />
          ))}
        </div>
      )}
      {holeCount > 0 && (
        <div role="group" aria-label={`${who} face-down cards`} className="flex flex-wrap justify-center">
          {Array.from({ length: holeCount }, (_, i) => (
            <TaxCardButton
              key={i}
              card={null}
              label={`Face-down card ${i + 1} of ${holeCount}`}
              ring={picked?.zone === "hole" && picked.index === i ? ring : null}
              onClick={() => onPick("hole", i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * The winner's take panel: the shithead's table cards, enlarged, in the centre of the felt
 * (the centre is idle during the tax). The card you take is ringed red.
 */
export function TaxTakePanel({
  name,
  faceUp,
  holeCount,
  pick,
  onTake,
}: {
  name: string;
  faceUp: Card[];
  holeCount: number;
  pick: TaxPick;
  onTake: (zone: "faceUp" | "hole", index: number) => void;
}) {
  return (
    <div role="group" aria-label={`${name}'s table cards: pick one to take`} className="relative rounded-[16px] border-[3px] border-ft-red bg-ft-ink/40 px-1 py-1">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-[11px] left-1/2 z-[2] -translate-x-1/2 rounded-full border-2 border-ft-ink bg-ft-red px-2 text-[11px] font-extrabold uppercase leading-[16px] tracking-[0.06em] text-white shadow-[2px_2px_0_#1a1340]"
      >
        Take
      </span>
      <TableCardRows faceUp={faceUp} holeCount={holeCount} who={`${name}'s`} picked={pick.take} ring="take" onPick={onTake} />
    </div>
  );
}

/** The pick if it is one of the table cards (a card from the hand is ringed in the hand row). */
function tableOnly(g: TaxPick["give"]): { zone: "faceUp" | "hole"; index: number } | null {
  return g && g.zone !== "hand" ? { zone: g.zone, index: g.index } : null;
}

/**
 * Your own table cards while you collect the tax: the same two rows, as buttons for the
 * card you give. (Your hand row is the third place a card to give can come from.)
 */
export function TaxGiveRows({
  faceUp,
  holeCount,
  pick,
  onGive,
}: {
  faceUp: Card[];
  holeCount: number;
  pick: TaxPick;
  onGive: (zone: "faceUp" | "hole", index: number) => void;
}) {
  return <TableCardRows faceUp={faceUp} holeCount={holeCount} who="Your" picked={tableOnly(pick.give)} ring="give" onPick={onGive} />;
}

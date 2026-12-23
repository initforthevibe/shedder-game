"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { Card } from "@/engine";
import { Sheet } from "@/components/table/Sheet";
import { GRANDMA_SWAP_TIP, TRICKS, type Trick } from "@/lib/journey/tricks";
import type { trickOptions, TrickMove } from "@/lib/journey/trickPlay";
import { useLayoutKind } from "./useLayoutKind";

type Options = ReturnType<typeof trickOptions>;
type Props = { options: Options; equipped: Trick[]; play: (move: TrickMove) => void };
const suits = { H: "♥", D: "♦", S: "♠", C: "♣", X: "" };
const label = (card: Card) => (card.rank === "JOKER" ? "Joker" : card.rank + " " + suits[card.suit]);
const keyStyle =
  "min-h-11 rounded-xl border-2 border-ft-ink bg-ft-cream px-3 py-2 font-bold text-ft-ink aria-pressed:bg-ft-gold disabled:opacity-50";

export function TrickButton({ options: o, equipped, play }: Props) {
  const [open, setOpen] = useState(false);
  const layout = useLayoutKind();
  const choosing = o.choices.length > 0;
  const ready = o.peek || o.mulligan || o.lucky || o.retry || o.swap;
  if (!ready && !o.known && !choosing) return null;
  const close = () => setOpen(false);
  return (
    <>
      <button className={keyStyle + " shrink-0 bg-ft-gold"} onClick={() => setOpen(true)}>
        Tricks
      </button>
      {(open || choosing) &&
        createPortal(
          <Sheet
            {...layout}
            title={choosing ? "Lucky Draw" : "Your Tricks"}
            contentKey={choosing ? "choose" : "tricks"}
            onClose={() => {
              if (choosing) play({ kind: "choose", index: 0 });
              close();
            }}
          >
            <div className="grid gap-3 px-5 pb-4">
              {o.known && (
                <strong role="status">
                  Face-down card {o.known.index + 1} · {label(o.known.card)}
                </strong>
              )}
              {choosing ? (
                <>
                  <p>Take one card. Closing takes the first.</p>
                  {o.choices.map((card, index) => (
                    <button
                      key={card.id}
                      className={keyStyle}
                      onClick={() => {
                        play({ kind: "choose", index });
                        close();
                      }}
                    >
                      {label(card)}
                    </button>
                  ))}
                </>
              ) : (
                <TrickActions
                  equipped={equipped}
                  options={o}
                  play={(move) => {
                    play(move);
                    if (move.kind !== "peek" && move.kind !== "lucky") close();
                  }}
                />
              )}
            </div>
          </Sheet>,
          document.body,
        )}
    </>
  );
}

function TrickActions({ options: o, play, equipped }: Props) {
  const [ids, setIds] = useState<string[]>([]);
  const [hand, setHand] = useState("");
  const [up, setUp] = useState("");
  const [first, setFirst] = useState<number | null>(null);
  const cardKeys = (cards: Card[], selected: string[], pick: (id: string) => void) => (
    <div className="flex flex-wrap gap-2">
      {cards.map((card) => (
        <button
          key={card.id}
          className={keyStyle}
          aria-pressed={selected.includes(card.id)}
          onClick={() => pick(card.id)}
        >
          {label(card)}
        </button>
      ))}
    </div>
  );
  return equipped.map((k) => (
    <section key={k} className="grid gap-2">
      <strong>
        {TRICKS[k][0]}
        {o.used.includes(k) && " · Used"}
      </strong>
      <span>{TRICKS[k][1]}</span>
      {k === "swap" && o.swap && <span className="block text-sm italic">{GRANDMA_SWAP_TIP}</span>}
      {k === "mulligan" && o.mulligan && (
        <>
          {cardKeys(o.hand, ids, (id) =>
            setIds(
              ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < Math.min(3, o.deck) ? [...ids, id] : ids,
            ),
          )}
          <button className={keyStyle} disabled={!ids.length} onClick={() => play({ kind: "mulligan", ids })}>
            Trade {ids.length} cards
          </button>
        </>
      )}
      {k === "swap" && o.swap && (
        <>
          Hand
          {cardKeys(o.hand, [hand], setHand)}
          Face up
          {cardKeys(o.up, [up], setUp)}
          <button className={keyStyle} disabled={!hand || !up} onClick={() => play({ kind: "swap", hand, up })}>
            Swap cards
          </button>
        </>
      )}
      {k === "lucky" && o.lucky && (
        <button className={keyStyle} onClick={() => play({ kind: "lucky" })}>
          See choices
        </button>
      )}
      {((k === "peek" && o.peek) || (k === "retry" && o.retry)) && (
        <>
          <span>From left to right{k === "retry" && first !== null ? " · Choose a backup" : ""}</span>
          <div className="flex gap-2">
            {Array.from({ length: o.holes }, (_, index) => (
              <button
                key={index}
                className={keyStyle}
                aria-pressed={k === "retry" && first === index}
                onClick={() => {
                  if (k === "peek") play({ kind: "peek", index });
                  else if (first === null || first === index) setFirst(first === null ? index : null);
                  else play({ kind: "retry", first, second: index });
                }}
              >
                {k === "peek" ? "Peek" : "Flip"} {index + 1}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  ));
}

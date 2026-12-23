"use client";

import { useState } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { Confetti } from "@/components/table/moments/ConfettiOverlay";
import { MomentsLayer, type FeltMomentsProps } from "@/components/table/moments/Moments";

/**
 * Each moment sticker held still on a felt-sized frame (the animation is switched off so they
 * can be checked), plus the confetti on a button. On the table the layer fills the felt area.
 */
const NONE: FeltMomentsProps = {
  burnFlash: false,
  callout: null,
  mystery: null,
  eat: null,
  ticker: null,
  error: null,
};

const CARD = { id: "k", rank: "K", suit: "S" } as const;

const STATES: { label: string; props: Partial<FeltMomentsProps> }[] = [
  { label: "Burned", props: { burnFlash: true } },
  { label: "Call-out to you (big)", props: { callout: { text: "SKIP", accent: "#2fc4b2", big: true, key: 1 } } },
  { label: "Call-out to you, reverse (big)", props: { callout: { text: "REVERSE", accent: "#8b5cf6", big: true, key: 1 } } },
  { label: "Call-out about others, reverse (small)", props: { callout: { text: "reverse", accent: "#8b5cf6", big: false, key: 1 } } },
  { label: "Call-out to others (small)", props: { callout: { text: "mirror", accent: "#8b5cf6", big: false, key: 1 } } },
  { label: "Someone ate the pile", props: { callout: { text: "Mara ate the pile \u{1F4A9}", accent: "#e8372a", big: false, key: 1 } } },
  { label: "You ate the pile", props: { eat: { misplay: false, key: 1 } } },
  { label: "Wrong card", props: { eat: { misplay: true, key: 1 } } },
  { label: "Mystery card, played", props: { mystery: { card: CARD, who: "you", outcome: "played", key: 1 } } },
  { label: "Mystery card, burned", props: { mystery: { card: { id: "t", rank: "10", suit: "H" }, who: "Mara", outcome: "burned", key: 1 } } },
  { label: "Mystery card, eaten", props: { mystery: { card: { id: "q", rank: "3", suit: "D" }, who: "you", outcome: "eaten", key: 1 } } },
  {
    label: "Toasts: error, ticker, skipped",
    props: { error: "Not a legal play", ticker: { text: "Played 2 cards!", key: 1 } },
  },
];

export function MomentStates() {
  const [confetti, setConfetti] = useState<number | null>(null);
  return (
    <div className="flex flex-col gap-8" data-testid="moment-states">
      <div className="flex flex-wrap gap-6">
        {STATES.map((s) => (
          <figure key={s.label} className="flex flex-col gap-2 font-ft-body text-[14px] text-ft-text">
            <figcaption>{s.label}</figcaption>
            <div className="relative h-[300px] w-[300px] overflow-hidden rounded-[44px] border-[3px] border-ft-ink bg-ft-panel shadow-[0_6px_0_#0d0624] [&_.ft-moment]:animate-none!">
              <MomentsLayer {...NONE} {...s.props} />
            </div>
          </figure>
        ))}
      </div>
      <div className="flex flex-col items-start gap-2 font-ft-body text-[14px] text-ft-text">
        <span>The winner&apos;s confetti: about 1.5 seconds, then it removes itself. With reduced motion it is a still Winner! sticker.</span>
        <PillButton variant="primary" size="md" onClick={() => setConfetti((c) => (c ?? 0) + 1)}>
          Play confetti
        </PillButton>
        {confetti !== null && <Confetti key={confetti} onDone={() => setConfetti(null)} />}
      </div>
    </div>
  );
}

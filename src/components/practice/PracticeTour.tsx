"use client";

import { useMemo, useState } from "react";
import type { RuleConfig } from "@/engine";
import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";
import { tourCards } from "@/lib/game/tips/tour";

/**
 * The practice tour: four felt cards between "Deal me in" and the deal, on a device's first
 * practice game (and after "Show tips again"). Skip or the last card ends it (`onDone`).
 */
export default function PracticeTour({ config, onDone }: { config: RuleConfig; onDone: () => void }) {
  const cards = useMemo(() => tourCards(config), [config]);
  const [i, setI] = useState(0);
  const card = cards[i];
  const last = i === cards.length - 1;

  return (
    <AuthCard wide title={card.title} lede={card.body}>
      {card.rows && card.rows.length > 0 && (
        <dl className="flex flex-col gap-2">
          {card.rows.map((r) => (
            <div key={r.label} className="flex items-baseline gap-3 rounded-[14px] border-[2.5px] border-ft-ink bg-white/60 px-3 py-2">
              <dt className="min-w-[4.5rem] font-ft-display text-[18px] leading-none">{r.label}</dt>
              <dd className="font-ft-body text-[16px] font-medium leading-snug">{r.text}</dd>
            </div>
          ))}
          {last && <p className="mt-1 font-ft-body text-[15px] font-medium text-ft-ink/70">The full list is in the menu, under Rules.</p>}
        </dl>
      )}
      <div className="mt-6 flex items-center justify-between gap-3">
        <span aria-label={`Card ${i + 1} of ${cards.length}`} className="flex gap-1.5">
          {cards.map((c, k) => (
            <span key={c.title} aria-hidden className={`size-2.5 rounded-full border-2 border-ft-ink ${k === i ? "bg-ft-ink" : "bg-transparent"}`} />
          ))}
        </span>
        <div className="flex gap-2">
          {!last && (
            <PillButton variant="secondary" size="md" onClick={onDone}>
              Skip
            </PillButton>
          )}
          <PillButton variant="primary" size="md" onClick={() => (last ? onDone() : setI(i + 1))}>
            {last ? "Let's play" : "Next"}
          </PillButton>
        </div>
      </div>
    </AuthCard>
  );
}

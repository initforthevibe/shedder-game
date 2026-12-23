import type { RuleConfig } from "@/engine";
import { activeRulesFor } from "@/lib/game/activeRules";
import { PlayingCard } from "@/components/ui/PlayingCard";

/** A representative face for each rule's card; the rank alone decides how it plays. */
function sampleCard(rank: string): string {
  if (rank === "JOKER") return "JOKER";
  return `${rank}♠`;
}

/** Rules sheet content for the felt table: each special card beside its name and effect, then house rules. */
export default function FeltRulesSheet({ config }: { config: RuleConfig }) {
  const { cards, extras, deckNote } = activeRulesFor(config);
  return (
    <div className="flex flex-col gap-3 px-5 pb-2 pt-1">
      <ul className="flex flex-col gap-3">
        {cards.map((c) => (
          <li key={c.rank} className="flex items-start gap-3">
            <PlayingCard card={sampleCard(c.rank)} size="xs" decorative />
            <div className="min-w-0">
              <p className="font-ft-display text-[18px] leading-tight text-ft-gold">{c.name}</p>
              <p className="font-ft-body text-[15px] leading-snug text-ft-text">{c.effect}</p>
            </div>
          </li>
        ))}
      </ul>
      {deckNote && (
        <p data-deck-note className="font-ft-display text-[16px] leading-tight text-ft-gold">
          {deckNote}
        </p>
      )}
      {extras.length > 0 && (
        <>
          <h3 className="mt-1 border-t-[3px] border-ft-ink pt-3 font-ft-display text-[18px] font-normal leading-tight text-ft-text">
            House rules
          </h3>
          <ul className="flex flex-col gap-2.5">
            {extras.map((e) => (
              <li key={e.name} className="flex gap-2.5">
                <span aria-hidden className="mt-[7px] size-2.5 flex-none rotate-45 rounded-[2px] bg-ft-gold" />
                <div className="min-w-0">
                  <p className="font-ft-display text-[16px] leading-tight text-ft-gold">{e.name}</p>
                  <p className="font-ft-body text-[15px] leading-snug text-ft-text">{e.effect}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

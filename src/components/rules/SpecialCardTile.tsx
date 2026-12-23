import type { CardRule } from "../../../content/rules";
import { PlayingCard } from "@/components/ui/PlayingCard";
import { Tile } from "@/components/ui/Tile";

/** The rules data has ranks but no suits; pick a fixed suit per rank for display only. */
const FACE: Record<string, string> = {
  "2": "2♠",
  "5": "5♥",
  "7": "7♦",
  "10": "10♣",
  "8": "8♠",
  Q: "Q♥",
  A: "A♦",
};

export function SpecialCardTile({
  card,
  titleAs = "h3",
}: {
  card: CardRule;
  titleAs?: "h3" | "h4";
}) {
  const face = FACE[card.card];
  return (
    <Tile tone="cream" titleAs={titleAs} title={card.name}>
      <div className="flex w-full flex-col gap-3 pb-5">
        <div className="flex items-center gap-3">
          {face ? (
            <PlayingCard card={face} size="sm" />
          ) : (
            <span aria-hidden className="text-4xl">
              {card.emoji}
            </span>
          )}
          <span className="font-ft-display text-[18px]">Card: {card.card}</span>
        </div>
        <p className="font-ft-body text-[17px] leading-snug">{card.effect}</p>
        <p className="rounded-xl border-2 border-ft-ink bg-ft-face px-3 py-1.5 font-ft-body text-[15px] font-bold">
          <span className="mr-2 font-ft-display text-[13px]">PLAYS ON</span>
          {card.playsOn}
        </p>
        {card.details.length > 0 && (
          <ul className="space-y-1 font-ft-body text-[15px] leading-snug">
            {card.details.map((detail) => (
              <li key={detail} className="before:mr-1 before:content-['›']">
                {detail}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Tile>
  );
}

/** Footnote tile used by the special-cards and variants chapters. */
export function NoteTile({ label, title, body }: { label: string; title: string; body: string }) {
  return (
    <Tile tone="gold" className="mt-8">
      <div className="w-full pb-5 font-ft-body text-[17px] leading-snug">
        <span className="mr-2 inline-block rounded-md border-2 border-ft-ink px-1.5 font-ft-display text-[13px]">
          {label}
        </span>
        <strong className="mr-2">{title}</strong>
        {body}
      </div>
    </Tile>
  );
}

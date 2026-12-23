import { CARD_RULES, DECK_LIMITS, VARIANTS } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { ChapterShell } from "./ChapterShell";
import { NoteTile, SpecialCardTile } from "./SpecialCardTile";

const saCards = CARD_RULES.filter((c) => c.variant === "sa");

export default function VariantsChapter() {
  return (
    <ChapterShell slug="variants">
      <div className="mb-14 grid gap-5 sm:grid-cols-3">
        {VARIANTS.map((variant) => (
          <Tile key={variant.name} tone="cream" titleAs="h3" title={variant.name}>
            <div className="w-full pb-5">
              <p className="mb-2 font-ft-body text-[15px] font-bold uppercase tracking-wide">
                {variant.tagline}
              </p>
              <p className="mb-3 text-left font-ft-body text-[17px] leading-snug">
                {variant.description}
              </p>
              <p className="rounded-xl border-2 border-ft-ink bg-ft-face px-3 py-1.5 font-ft-display text-[15px]">
                {variant.cards}
              </p>
            </div>
          </Tile>
        ))}
      </div>

      <h3 className="mb-6 font-ft-display text-[28px] leading-none text-ft-gold">
        The Expansion Pack Arsenal
      </h3>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {saCards.map((card) => (
          <SpecialCardTile key={card.rank} card={card} titleAs="h4" />
        ))}
      </div>

      <NoteTile label="TABLE SIZE" title={DECK_LIMITS.title} body={DECK_LIMITS.body} />
    </ChapterShell>
  );
}

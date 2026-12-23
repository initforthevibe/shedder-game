import { CARD_RULES, THREE_RULE } from "../../../content/rules";
import { ChapterShell } from "./ChapterShell";
import { NoteTile, SpecialCardTile } from "./SpecialCardTile";

const coreCards = CARD_RULES.filter((c) => c.variant === "core");

export default function SpecialCardsChapter() {
  return (
    <ChapterShell slug="special-cards">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {coreCards.map((card) => (
          <SpecialCardTile key={card.rank} card={card} titleAs="h3" />
        ))}
      </div>
      <NoteTile label="NOTE" title={THREE_RULE.title} body={THREE_RULE.body} />
    </ChapterShell>
  );
}

import { CARD_TYPES } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { ChapterShell, TileBody } from "./ChapterShell";

export default function CardTypesChapter() {
  return (
    <ChapterShell slug="card-types">
      <div className="grid gap-6 sm:grid-cols-3">
        {CARD_TYPES.map((type) => (
          <Tile key={type.name} tone="cream" titleAs="h3" title={type.name}>
            <span aria-hidden className="mb-2 block text-5xl">
              {type.icon}
            </span>
            <TileBody>{type.description}</TileBody>
          </Tile>
        ))}
      </div>
    </ChapterShell>
  );
}

import { BASE_RULES } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { ChapterShell, TileBody } from "./ChapterShell";

export default function BaseRulesChapter() {
  return (
    <ChapterShell slug="base-rules">
      <div className="grid gap-5 md:grid-cols-2">
        {BASE_RULES.map((rule, i) => (
          <Tile key={rule.title} tone="cream" titleAs="h3" title={`${i + 1}. ${rule.title}`}>
            <TileBody>{rule.body}</TileBody>
          </Tile>
        ))}
      </div>
    </ChapterShell>
  );
}

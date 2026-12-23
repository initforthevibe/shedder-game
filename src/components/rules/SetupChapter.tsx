import { SETUP_STEPS } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { ChapterShell, TileBody } from "./ChapterShell";

export default function SetupChapter() {
  return (
    <ChapterShell slug="setup">
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {SETUP_STEPS.map((step, i) => (
          <Tile key={step.title} tone="cream" titleAs="h3" title={`${i + 1}. ${step.title}`}>
            <TileBody>{step.description}</TileBody>
          </Tile>
        ))}
      </div>
    </ChapterShell>
  );
}

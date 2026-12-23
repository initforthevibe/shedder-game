import { RULES_ANSWERS } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { TileBody } from "./ChapterShell";

/** Direct answers to the first questions, as plain headings and sentences (server-rendered, easy to quote). */
export default function RulesAnswers() {
  return (
    <section aria-labelledby="rules-in-short" className="mx-auto max-w-5xl px-4 pb-6 pt-2">
      <h2 id="rules-in-short" className="mb-6 font-ft-display text-[40px] leading-none text-ft-gold">
        Shithead quick answers
      </h2>
      <div className="grid gap-5 md:grid-cols-2">
        {RULES_ANSWERS.map((a) => (
          <Tile key={a.title} tone="cream" titleAs="h3" title={a.title}>
            <TileBody>{a.body}</TileBody>
          </Tile>
        ))}
      </div>
    </section>
  );
}

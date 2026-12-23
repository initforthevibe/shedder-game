import { PRISON_RULES, STEALING_RULE, type PrisonRule } from "../../../content/rules";
import { Tile } from "@/components/ui/Tile";
import { ChapterShell, TileBody } from "./ChapterShell";

/** Stealing is a house rule kept in the ruleset's `cards`, not in `prison`, so it is not in PRISON_RULES; it leads the list. */
const HOUSE_RULES: PrisonRule[] = [{ ...STEALING_RULE, digital: true }, ...PRISON_RULES];

export default function PrisonRulesChapter() {
  return (
    <ChapterShell
      slug="prison-rules"
      intro="Optional rules for when the base game isn't chaotic enough. Use at your own risk. Friendships may be tested."
    >
      <div className="grid gap-5 sm:grid-cols-2">
        {HOUSE_RULES.map((rule) => (
          <Tile key={rule.title} tone="cream" titleAs="h3" title={rule.title}>
            <div className="w-full">
              <span
                className={`mb-2 inline-block rounded-md border-2 border-ft-ink px-1.5 font-ft-display text-[13px] ${
                  rule.digital ? "bg-ft-gold" : "bg-ft-red text-white"
                }`}
              >
                {rule.digital ? "ONLINE TOGGLE" : "TABLE ONLY"}
              </span>
              <TileBody>{rule.body}</TileBody>
            </div>
          </Tile>
        ))}
      </div>
    </ChapterShell>
  );
}

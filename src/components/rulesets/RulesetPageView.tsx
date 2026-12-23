import type { ReactNode } from "react";
import { CARD_CLASS, Chip } from "@/components/leagues/parts";
import { rulesetLine, stealingOf } from "@/lib/game/customRuleset";
import { authorLabel, votesLabel } from "@/lib/game/marketplace";
import { houseLine } from "@/lib/game/rulesetHouse";
import { TABLE_LEVEL_LABEL } from "@/lib/game/tableLevel";
import type { PublicRuleset } from "@/lib/game/publishedRulesets";

export interface RulesetPageViewProps {
  ruleset: PublicRuleset;
  /** The keys under the card (RulesetPageActions, or a sample in the style guide). */
  actions: ReactNode;
}

/** The badge a ruleset wears: Official wins over Featured; null for an ordinary one. */
export function rulesetBadge(r: Pick<PublicRuleset, "official" | "featured">): string | null {
  if (r.official) return "Official";
  return r.featured ? "Featured by shithead.eu" : null;
}

/**
 * The public page of one published ruleset (DEV-1282): what it is, who made it, and the keys to
 * play it. An older ruleset has no house, so it shows no house line and no starting level.
 */
export function RulesetPageView({ ruleset, actions }: RulesetPageViewProps) {
  const badge = rulesetBadge(ruleset);
  const house = ruleset.ruleset.house;
  return (
    <div className={`${CARD_CLASS} mx-auto w-full max-w-[44rem] sm:p-8`}>
      <div className="flex flex-wrap gap-1.5">
        {badge && <Chip tone={ruleset.official ? "cream" : "teal"}>{badge}</Chip>}
        <Chip tone="gold">{votesLabel(ruleset.votes)}</Chip>
        <Chip>By {authorLabel(ruleset.author, ruleset.official)}</Chip>
        {house && <Chip tone="blue">{TABLE_LEVEL_LABEL[house.level]}</Chip>}
      </div>
      <h1 className="mt-4 break-words font-ft-display text-[36px] font-normal leading-none sm:text-[46px]">{ruleset.name}</h1>
      <p className="mt-4 font-ft-body text-[18px] font-medium leading-snug text-ft-ink/85">{rulesetLine(ruleset.ruleset)}</p>
      {house && (
        <p className="mt-2 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/70">
          {houseLine(house, stealingOf(ruleset.ruleset))}
        </p>
      )}
      <div className="mt-6">{actions}</div>
    </div>
  );
}

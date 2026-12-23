import type { ReactNode } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { CARD_CLASS, Chip, EmptyCard, ErrorBox, PageHeading, SkeletonBlocks } from "@/components/leagues/parts";
import { rulesetHouseLine, rulesetLine } from "@/lib/game/customRuleset";
import { rulesetBadge } from "./RulesetPageView";
import { authorLabel, votesLabel, type MarketSort, type PublishedRuleset } from "@/lib/game/marketplace";

export interface RulesetMarketViewProps {
  sort: MarketSort;
  onSort: (sort: MarketSort) => void;
  /** null while loading */
  rulesets: PublishedRuleset[] | null;
  loadError: string | null;
  /** Fixed error line per ruleset id. */
  errors: Record<string, string>;
  /** Ids with a request in flight. */
  busy: ReadonlySet<string>;
  /** Ids already saved or reported in this visit. */
  saved: ReadonlySet<string>;
  reported: ReadonlySet<string>;
  /** Ids whose Share panel is open. */
  sharing: ReadonlySet<string>;
  onVote: (r: PublishedRuleset) => void;
  onSave: (r: PublishedRuleset) => void;
  onReport: (r: PublishedRuleset) => void;
  onToggleShare: (r: PublishedRuleset) => void;
  /** The open Share panel of a card (InvitePanel, or a sample in the style guide). */
  renderShare: (r: PublishedRuleset) => ReactNode;
}

const TABS: { sort: MarketSort; label: string }[] = [
  { sort: "popular", label: "Popular" },
  { sort: "new", label: "New" },
];

/** Presentational body of /rulesets: tabs, then one sticker card per published ruleset. */
export function RulesetMarketView({
  sort,
  onSort,
  rulesets,
  loadError,
  errors,
  busy,
  saved,
  reported,
  sharing,
  onVote,
  onSave,
  onReport,
  onToggleShare,
  renderShare,
}: RulesetMarketViewProps) {
  return (
    <>
      <PageHeading title="Rulesets" lede="Custom tables other players made. Vote for the good ones, save a copy and play it." />

      <div role="group" aria-label="Sort rulesets" className="mb-6 flex gap-3">
        {TABS.map((t) => (
          <PillButton
            key={t.sort}
            variant={t.sort === sort ? "primary" : "secondary"}
            size="sm"
            aria-pressed={t.sort === sort}
            onClick={() => onSort(t.sort)}
          >
            {t.label}
          </PillButton>
        ))}
      </div>

      {loadError && (
        <div className="mb-6">
          <ErrorBox>{loadError}</ErrorBox>
        </div>
      )}

      {rulesets === null && !loadError && (
        <SkeletonBlocks count={3} className="h-[170px]" wrapperClassName="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" />
      )}

      {rulesets !== null && rulesets.length === 0 && (
        <EmptyCard title="Nothing published yet">
          Save a Custom ruleset on your account page and publish it. Be the first.
        </EmptyCard>
      )}

      {rulesets !== null && rulesets.length > 0 && (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {rulesets.map((r) => {
            const rowBusy = busy.has(r.id);
            const badge = rulesetBadge(r);
            const house = rulesetHouseLine(r.ruleset);
            return (
              <li key={r.id} className={`${CARD_CLASS} flex flex-col gap-3 sm:p-5`}>
                <h2 className="break-words font-ft-display text-[24px] font-normal leading-tight">{r.name}</h2>
                <div>
                  <p className="font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">{rulesetLine(r.ruleset)}</p>
                  {house && <p className="mt-1 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/65">{house}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Chip tone="gold">{votesLabel(r.votes)}</Chip>
                  {badge && <Chip tone={r.official ? "cream" : "teal"}>{badge}</Chip>}
                  <Chip>{r.mine ? "By you" : `By ${authorLabel(r.author, r.official)}`}</Chip>
                </div>
                {errors[r.id] && <ErrorBox>{errors[r.id]}</ErrorBox>}
                <div className="mt-auto flex flex-wrap gap-3">
                  <PillButton variant="pink" size="sm" href={`/play?ruleset=${r.id}`} aria-label={`Play ${r.name}`}>
                    Play
                  </PillButton>
                  <PillButton
                    variant="secondary"
                    size="sm"
                    aria-expanded={sharing.has(r.id)}
                    aria-label={`Share ${r.name}`}
                    onClick={() => onToggleShare(r)}
                  >
                    Share
                  </PillButton>
                  <PillButton variant="secondary" size="sm" href={`/rulesets/${r.id}`} aria-label={`Open the page of ${r.name}`}>
                    Open page
                  </PillButton>
                </div>
                <div className="flex flex-wrap gap-3">
                  {!r.mine && (
                    <PillButton
                      variant="primary"
                      size="sm"
                      aria-pressed={r.voted}
                      aria-label={`${r.voted ? "Remove your vote from" : "Vote for"} ${r.name}`}
                      disabled={rowBusy}
                      onClick={() => onVote(r)}
                    >
                      {r.voted ? "Voted" : "Vote"}
                    </PillButton>
                  )}
                  <PillButton
                    variant="go"
                    size="sm"
                    aria-label={`Save a copy of ${r.name}`}
                    disabled={rowBusy || saved.has(r.id)}
                    onClick={() => onSave(r)}
                  >
                    {saved.has(r.id) ? "Saved" : "Save copy"}
                  </PillButton>
                  {!r.mine && (
                    <PillButton
                      variant="secondary"
                      size="sm"
                      aria-label={`Report ${r.name}`}
                      disabled={rowBusy || reported.has(r.id)}
                      onClick={() => onReport(r)}
                    >
                      {reported.has(r.id) ? "Reported" : "Report"}
                    </PillButton>
                  )}
                </div>
                {sharing.has(r.id) && renderShare(r)}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

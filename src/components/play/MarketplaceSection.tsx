"use client";

import { useId, useState } from "react";
import { rulesetBadge } from "@/components/rulesets/RulesetPageView";
import { PillButton } from "@/components/ui/PillButton";
import { setupMarketRows } from "@/lib/game/marketplaceSetup";
import { usePublishedRulesets, type PublishedRulesetsControl } from "@/lib/game/usePublishedRulesets";
import type { CustomRuleset } from "@/lib/game/customRuleset";

/**
 * "From the marketplace" under "Your rulesets" in the Custom setup (DEV-583): a closed fold-out that
 * fetches the most popular published rulesets when first opened. "Use this" loads one into the
 * editor as an unsaved table (the host can still save a copy below the editor).
 */
export function MarketplaceSection({ onUse }: { onUse: (ruleset: CustomRuleset) => void }) {
  const market = usePublishedRulesets();
  const [open, setOpen] = useState(false);
  return (
    <MarketplaceSectionView
      open={open}
      onToggle={() => {
        if (!open) market.load();
        setOpen(!open);
      }}
      status={market.status}
      list={market.list}
      onRetry={market.load}
      onUse={onUse}
    />
  );
}

/** The presentational section; the style guide renders it with sample props. */
export function MarketplaceSectionView({
  open,
  onToggle,
  status,
  list,
  onRetry,
  onUse,
}: {
  open: boolean;
  onToggle: () => void;
  status: PublishedRulesetsControl["status"];
  list: PublishedRulesetsControl["list"];
  onRetry: () => void;
  onUse: (ruleset: CustomRuleset) => void;
}) {
  const id = useId();
  const rows = setupMarketRows(list);
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className="ft-press ft-press-sm relative flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-2.5 text-left font-ft-display text-[18px] text-ft-ink"
      >
        From the marketplace
        <span className="font-ft-body text-[14px] font-bold uppercase tracking-[0.06em] text-ft-ink/60">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div id={id} className="mt-3">
          {(status === "loading" || status === "idle") && (
            <p role="status" className="font-ft-body text-[15px] font-medium text-ft-ink/70">
              Loading rulesets...
            </p>
          )}
          {status === "error" && (
            <div className="flex flex-col items-start gap-2">
              <p role="alert" className="font-ft-body text-[15px] font-bold text-ft-ink">
                Could not load the rulesets.
              </p>
              <PillButton variant="primary" size="sm" onClick={onRetry}>
                Try again
              </PillButton>
            </div>
          )}
          {status === "ready" && rows.length === 0 && (
            <p className="font-ft-body text-[15px] font-medium text-ft-ink/70">No rulesets published yet.</p>
          )}
          {status === "ready" && rows.length > 0 && (
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-3 rounded-[12px] border-[3px] border-ft-ink bg-ft-face px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-ft-display text-[18px] leading-tight text-ft-ink">{r.name}</p>
                    <p className="font-ft-body text-[14px] font-medium leading-snug text-ft-ink/75">{r.line}</p>
                    {r.house && <p className="font-ft-body text-[13px] font-medium leading-snug text-ft-ink/65">{r.house}</p>}
                    <p className="font-ft-body text-[13px] font-bold text-ft-ink/60">
                      {r.votes} · by {r.author}
                      {r.official && (
                        <span className="ml-1.5 rounded-full border-2 border-ft-ink bg-ft-cream px-1.5 py-px text-[11px] font-extrabold uppercase text-ft-ink">
                          Official
                        </span>
                      )}
                      {rulesetBadge(r) && !r.official && (
                        <span className="ml-1.5 rounded-full border-2 border-ft-ink bg-ft-teal px-1.5 py-px text-[11px] font-extrabold uppercase text-ft-ink">
                          {rulesetBadge(r)}
                        </span>
                      )}
                    </p>
                  </div>
                  <PillButton variant="go" size="sm" className="min-h-[44px] flex-none" aria-label={`Use ${r.name}`} onClick={() => onUse(r.ruleset)}>
                    Use this
                  </PillButton>
                </li>
              ))}
            </ul>
          )}
          <a
            href="/rulesets"
            className="mt-2 inline-flex min-h-[44px] items-center font-ft-body text-[15px] font-bold text-ft-ink underline underline-offset-4"
          >
            See all rulesets
          </a>
        </div>
      )}
    </div>
  );
}

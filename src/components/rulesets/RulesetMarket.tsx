"use client";

import { useCallback, useEffect, useState } from "react";
import {
  applyVote,
  marketplaceErrorMessage,
  sortListing,
  type MarketAction,
  type MarketSort,
  type PublishedRuleset,
} from "@/lib/game/marketplace";
import { InvitePanel } from "@/components/invites/InvitePanel";
import { rulesetSharePath } from "@/lib/invites/share";
import { RulesetMarketView } from "./RulesetMarketView";
import { RULESET_SHARE_HEADING, RULESET_SHARE_LEDE } from "./rulesetShareCopy";

/** Data and actions for /rulesets; the markup lives in RulesetMarketView. */
export function RulesetMarket() {
  const [sort, setSort] = useState<MarketSort>("popular");
  const [rulesets, setRulesets] = useState<PublishedRuleset[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const [reported, setReported] = useState<ReadonlySet<string>>(new Set());
  const [sharing, setSharing] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    let live = true;
    fetch(`/api/rulesets/published?sort=${sort}`)
      .then(async (res) => {
        const json = res.ok ? ((await res.json().catch(() => null)) as { rulesets?: PublishedRuleset[] } | null) : null;
        if (!live) return;
        if (json?.rulesets) {
          setRulesets(sortListing(json.rulesets, sort));
          setLoadError(null);
        } else {
          setLoadError(marketplaceErrorMessage("load", res.status));
        }
      })
      .catch(() => live && setLoadError(marketplaceErrorMessage("load", "network")));
    return () => {
      live = false;
    };
  }, [sort]);

  const changeSort = useCallback((next: MarketSort) => {
    setRulesets(null);
    setLoadError(null);
    setSort(next);
  }, []);

  const run = useCallback(async (id: string, action: MarketAction, request: () => Promise<Response>, onOk: (res: Response) => void | Promise<void>) => {
    setBusy((b) => new Set(b).add(id));
    setErrors((e) => {
      const next = { ...e };
      delete next[id];
      return next;
    });
    try {
      const res = await request();
      if (!res.ok) {
        setErrors((e) => ({ ...e, [id]: marketplaceErrorMessage(action, res.status) }));
        return;
      }
      await onOk(res);
    } catch {
      setErrors((e) => ({ ...e, [id]: marketplaceErrorMessage(action, "network") }));
    } finally {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(id);
        return next;
      });
    }
  }, []);

  const post = (url: string, method: string) => () => fetch(url, { method, headers: { "Content-Type": "application/json" } });

  return (
    <RulesetMarketView
      sort={sort}
      onSort={changeSort}
      rulesets={rulesets}
      loadError={loadError}
      errors={errors}
      busy={busy}
      saved={saved}
      reported={reported}
      sharing={sharing}
      renderShare={(r) => (
        <InvitePanel
          kind="ruleset"
          path={rulesetSharePath(r.id)}
          rulesetName={r.name}
          heading={RULESET_SHARE_HEADING}
          lede={RULESET_SHARE_LEDE}
        />
      )}
      onToggleShare={(r) =>
        setSharing((s) => {
          const next = new Set(s);
          if (!next.delete(r.id)) next.add(r.id);
          return next;
        })
      }
      onVote={(r) => {
        const want = !r.voted;
        void run(r.id, "vote", post(`/api/rulesets/published/${r.id}/vote`, want ? "PUT" : "DELETE"), async (res) => {
          const json = (await res.json().catch(() => null)) as { votes?: number } | null;
          // The row keeps its place until the tab is reloaded; only its count and key change.
          setRulesets((list) =>
            (list ?? []).map((x) => {
              if (x.id !== r.id) return x;
              const next = applyVote(x, want);
              return typeof json?.votes === "number" ? { ...next, votes: json.votes } : next;
            }),
          );
        });
      }}
      onSave={(r) => void run(r.id, "save", post(`/api/rulesets/published/${r.id}/save`, "POST"), () => setSaved((s) => new Set(s).add(r.id)))}
      onReport={(r) => void run(r.id, "report", post(`/api/rulesets/published/${r.id}/report`, "POST"), () => setReported((s) => new Set(s).add(r.id)))}
    />
  );
}

"use client";

import { useCallback, useRef, useState } from "react";
import type { PublishedRuleset } from "./marketplace";
import { setupMarketUrl } from "./marketplaceSetup";

export interface PublishedRulesetsControl {
  list: PublishedRuleset[];
  /** idle until `load` is called (the section is closed), then loading, ready or error. */
  status: "idle" | "loading" | "ready" | "error";
  /** Fetches the popular listing once; calling it again after an error retries. */
  load: () => void;
}

/** The marketplace's popular rulesets for the setup screens, fetched only when asked for. */
export function usePublishedRulesets(): PublishedRulesetsControl {
  const [list, setList] = useState<PublishedRuleset[]>([]);
  const [status, setStatus] = useState<PublishedRulesetsControl["status"]>("idle");
  const started = useRef(false);

  const load = useCallback(() => {
    if (started.current) return;
    started.current = true;
    setStatus("loading");
    fetch(setupMarketUrl())
      .then(async (res) => {
        const json = res.ok ? ((await res.json().catch(() => null)) as { rulesets?: PublishedRuleset[] } | null) : null;
        if (json && Array.isArray(json.rulesets)) {
          setList(json.rulesets);
          setStatus("ready");
        } else {
          started.current = false;
          setStatus("error");
        }
      })
      .catch(() => {
        started.current = false;
        setStatus("error");
      });
  }, []);

  return { list, status, load };
}

"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  dropMissingSaved,
  preferredOf,
  savedRulesetErrorMessage,
  withPreferred,
  type CustomRuleset,
  type SavedRuleset,
  type SetupChoice,
} from "./customRuleset";
import { readCachedPreferred, writeCachedPreferred } from "./preferredRulesetCache";

export type SaveResult = { ok: true; saved: SavedRuleset } | { ok: false; error: string };

/**
 * The signed-in player's saved rulesets, for the setup screens (/play, a new league, the lobby
 * editor, practice). `save` is left out where the setup offers no save form (practice).
 */
export interface SavedRulesetsControl {
  list: SavedRuleset[];
  status: "loading" | "ready" | "error";
  save?: (name: string, ruleset: CustomRuleset) => Promise<SaveResult>;
}

export interface SavedRulesetsOptions {
  /**
   * Practice (DEV-1164): read only (no `save`), and only for a signed-in player: the local session is
   * read first, so a signed-out visitor makes no request. The cached preferred ruleset is offered at
   * once; the deal never waits for the account.
   */
  practice?: boolean;
  /**
   * Called with every list the hook learns: the cached preferred one first in practice
   * (`complete` false), then the account's full list (`complete` true).
   */
  onList?: (list: SavedRuleset[], complete: boolean) => void;
}

/** Loads the list once on mount (GET /api/rulesets) and saves new ones (POST). */
export function useSavedRulesets(options: SavedRulesetsOptions = {}): SavedRulesetsControl {
  const { practice = false } = options;
  const [list, setList] = useState<SavedRuleset[]>([]);
  const [status, setStatus] = useState<SavedRulesetsControl["status"]>("loading");
  const onListRef = useRef(options.onList);
  useEffect(() => {
    onListRef.current = options.onList;
  });

  useEffect(() => {
    let live = true;
    const learn = (next: SavedRuleset[], complete: boolean) => {
      setList(next);
      onListRef.current?.(next, complete);
    };
    async function load() {
      // The local session only (no request): who the cache belongs to, and in practice whether to ask at all.
      const { data } = await createClient().auth.getSession().catch(() => ({ data: { session: null } }));
      if (!live) return;
      const ownerId = data.session?.user.id ?? null;
      if (practice) {
        if (!ownerId) {
          setStatus("error");
          return;
        }
        const cached = readCachedPreferred(ownerId);
        if (cached) learn([cached], false);
      }
      const res = await fetch("/api/rulesets");
      const json = res.ok ? ((await res.json().catch(() => null)) as { rulesets?: SavedRuleset[] } | null) : null;
      if (!live) return;
      if (json?.rulesets) {
        if (ownerId) writeCachedPreferred(ownerId, preferredOf(json.rulesets));
        learn(json.rulesets, true);
        setStatus("ready");
      } else {
        setStatus("error");
      }
    }
    load().catch(() => live && setStatus("error"));
    return () => {
      live = false;
    };
  }, [practice]);

  const save = useCallback(async (name: string, ruleset: CustomRuleset): Promise<SaveResult> => {
    try {
      const res = await fetch("/api/rulesets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, ruleset }),
      });
      const json = res.ok ? ((await res.json().catch(() => null)) as { ruleset?: SavedRuleset } | null) : null;
      if (!json?.ruleset) return { ok: false, error: savedRulesetErrorMessage(res.status) };
      const saved = { ...json.ruleset, preferred: false };
      setList((prev) => [...prev, saved]);
      return { ok: true, saved };
    } catch {
      return { ok: false, error: savedRulesetErrorMessage("network") };
    }
  }, []);

  return practice ? { list, status } : { list, status, save };
}

type PreferredForm = {
  ruleset: SetupChoice;
  custom: CustomRuleset | null;
  saved: { id: string; name: string } | null;
  stealing: boolean;
};

/**
 * Opens a setup on the player's preferred ruleset (DEV-1164) until they touch the ruleset choice:
 * pass `onList` to `useSavedRulesets` and call `markTouched` when the player changes the ruleset,
 * its table or Stealing (`rulesetTouched`). A late answer never overrides a choice they made, except
 * that a saved ruleset gone from the account's full list becomes an unsaved copy (`dropMissingSaved`).
 */
export function usePreferredStart<T extends PreferredForm>(
  setState: Dispatch<SetStateAction<T>>,
): { onList: (list: SavedRuleset[], complete: boolean) => void; markTouched: () => void } {
  const touched = useRef(false);
  const onList = useCallback(
    (list: SavedRuleset[], complete: boolean) => {
      setState((s) => {
        const next = touched.current ? s : withPreferred(s, list);
        return complete ? dropMissingSaved(next, list) : next;
      });
    },
    [setState],
  );
  const markTouched = useCallback(() => {
    touched.current = true;
  }, []);
  return { onList, markTouched };
}

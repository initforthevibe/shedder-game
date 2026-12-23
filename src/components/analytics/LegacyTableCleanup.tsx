"use client";

import { useEffect } from "react";
import { LEGACY_TABLE_SKIN_KEY, urlWithoutTableParam } from "@/lib/legacyTable";

/**
 * Mounted once in the root layout. The arcade table is gone, so its per-device skin key and the
 * old `?table=` link parameter do nothing; this removes the key and strips the parameter from
 * the address (no reload), so old bookmarks and shared links stop carrying them.
 */
export function LegacyTableCleanup() {
  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_TABLE_SKIN_KEY);
    } catch {
      // storage blocked: nothing to clean
    }
    const { pathname, search, hash } = window.location;
    const clean = urlWithoutTableParam(pathname, search, hash);
    if (clean !== null) window.history.replaceState(window.history.state, "", clean);
  }, []);
  return null;
}

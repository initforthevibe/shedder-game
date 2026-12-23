"use client";

import { useCallback, useSyncExternalStore } from "react";
import { copyText, displayText, isCleanCopyNow, type CopyKey } from "./clean";

const noop = () => () => {};

/**
 * Whether clean copy mode is on. False on the server and for the hydrating render, so markup never
 * differs; it turns true right after hydration inside the Shedder wrapper (or in a clean build).
 */
export function useCleanCopy(): boolean {
  return useSyncExternalStore(noop, isCleanCopyNow, () => false);
}

/** `t(key, vars)` for the keyed table and `c(text)` for text from a data module. */
export function useCopy(): {
  clean: boolean;
  t: (key: CopyKey, vars?: Record<string, string>) => string;
  c: (text: string) => string;
} {
  const clean = useCleanCopy();
  const t = useCallback((key: CopyKey, vars?: Record<string, string>) => copyText(key, clean, vars), [clean]);
  const c = useCallback((text: string) => displayText(text, clean), [clean]);
  return { clean, t, c };
}

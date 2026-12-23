"use client";

import { useEffect } from "react";
import { useCleanCopy } from "@/lib/copy/useCleanCopy";
import { startCleanCopyPass } from "@/lib/copy/domPass";

/**
 * Mounted once in the root layout. In clean copy mode (the Shedder wrapper, or a clean build) it
 * runs the term list over the page after hydration and keeps doing so as the page changes, so any
 * visible text no call site knew about (rules, tips, journey, the homepage, chat) is clean too.
 * Renders nothing; with clean copy off it does nothing at all.
 */
export function CleanCopyBoundary() {
  const clean = useCleanCopy();
  useEffect(() => {
    if (!clean) return;
    return startCleanCopyPass(document);
  }, [clean]);
  return null;
}

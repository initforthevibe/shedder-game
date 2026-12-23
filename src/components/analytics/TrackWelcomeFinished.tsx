"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { WELCOMED_PARAM } from "@/lib/auth/onboarding";
import { track } from "@/lib/analytics/track";

// One report per page load: a double tap that runs the server action twice lands here twice.
let reported = false;

/**
 * Mounted once in the root layout. When a page is reached with `?welcomed=1` (set by the server
 * only after a saved finish) it reports welcome_finished, then removes the marker from the
 * address so a reload or a shared link does not report it again.
 */
export function TrackWelcomeFinished() {
  const marker = useSearchParams().get(WELCOMED_PARAM);
  useEffect(() => {
    if (marker !== "1") return;
    if (!reported) {
      reported = true;
      track("welcome_finished");
    }
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete(WELCOMED_PARAM);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // replaceState can throw (sandboxed frames): the address keeps the marker
    }
  }, [marker]);
  return null;
}

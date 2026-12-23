"use client";

import { useEffect, useRef } from "react";
import { JOINED_PARAM } from "@/lib/auth/onboarding";
import { track } from "@/lib/analytics/track";

/**
 * Rendered by /welcome only when the page was reached straight from a confirmed sign-up link
 * (`?joined=1`). Reports signup_finished once, then removes the marker from the address so a
 * reload or a shared link does not report it again. The ref keeps React Strict Mode's second
 * effect run from reporting twice.
 */
export function TrackSignupFinished() {
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return;
    done.current = true;
    track("signup_finished");
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete(JOINED_PARAM);
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // replaceState can throw (sandboxed frames): the address keeps the marker
    }
  }, []);
  return null;
}

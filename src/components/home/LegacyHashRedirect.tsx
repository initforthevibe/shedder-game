"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { legacyHashToRulesPath } from "@/lib/rulesChapters";

/** Old homepage anchors (`/#setup`) now live on `/rules`; forward them. Renders nothing. */
export function LegacyHashRedirect() {
  const router = useRouter();

  useEffect(() => {
    const forward = () => {
      const target = legacyHashToRulesPath(window.location.hash);
      if (target) router.replace(target);
    };
    forward();
    // An old anchor followed while the homepage is already open changes only the hash.
    window.addEventListener("hashchange", forward);
    return () => window.removeEventListener("hashchange", forward);
  }, [router]);

  return null;
}

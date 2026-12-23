"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ANNOUNCEMENT, ANNOUNCEMENT_DISMISS_KEY, announcementDismissed } from "@/lib/announcement";

/**
 * A temporary banner across the top of the homepage. The text lives in `src/lib/announcement.ts`;
 * set `ANNOUNCEMENT` to null to take it down. The X closes it for the rest of the browser session
 * (sessionStorage, DEV-1238). The server always renders it open; a visitor who closed it and then
 * reloads the page sees it disappear right after hydration, while a client-side navigation back
 * home never shows it.
 */
const listeners = new Set<() => void>();

/** Closed on this page view, also when sessionStorage refuses the write. */
let closedThisPage = false;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function readStored(): string | null {
  try {
    return window.sessionStorage.getItem(ANNOUNCEMENT_DISMISS_KEY);
  } catch {
    return null; // storage blocked: the banner just stays
  }
}

function dismiss(text: string) {
  try {
    window.sessionStorage.setItem(ANNOUNCEMENT_DISMISS_KEY, text);
  } catch {
    // storage blocked: still close it for this page view below
  }
  closedThisPage = true;
  listeners.forEach((l) => l());
}

export function AnnouncementBanner() {
  const hidden = useSyncExternalStore(
    subscribe,
    () => closedThisPage || announcementDismissed(ANNOUNCEMENT, readStored()),
    () => false,
  );
  if (!ANNOUNCEMENT || hidden) return null;
  const { text } = ANNOUNCEMENT;
  return (
    <aside aria-label="Announcement" className="relative border-b-[3px] border-ft-ink bg-ft-gold text-ft-ink">
      <Link
        href={ANNOUNCEMENT.href}
        className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-center gap-x-3 gap-y-1 py-2.5 pl-12 pr-12 text-center font-extrabold no-underline"
      >
        <span className="rounded-full border-2 border-ft-ink bg-ft-ink px-2.5 py-0.5 text-[12px] uppercase tracking-wide text-ft-gold">
          {ANNOUNCEMENT.tag}
        </span>
        <span className="text-[16px]">{text}</span>
        <span className="text-[15px] underline decoration-2 underline-offset-2">{ANNOUNCEMENT.cta}</span>
      </Link>
      <button
        type="button"
        aria-label="Close announcement"
        onClick={() => dismiss(text)}
        className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-[22px] font-extrabold leading-none text-ft-ink hover:bg-[#0000001a] focus-visible:outline-[3px] focus-visible:outline-offset-[-3px] focus-visible:outline-ft-ink"
      >
        <span aria-hidden="true">×</span>
      </button>
    </aside>
  );
}

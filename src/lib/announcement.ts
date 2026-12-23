/** The temporary homepage banner (`AnnouncementBanner`). Set `ANNOUNCEMENT` to null to remove it. */
export interface Announcement {
  tag: string;
  text: string;
  cta: string;
  href: string;
}

export const ANNOUNCEMENT: Announcement | null = {
  tag: "New",
  text: "Story Mode is here: find Grandma's stolen deck.",
  cta: "Play Story Mode",
  href: "/journey",
};

/**
 * A visitor can close the banner for the rest of the browser session (DEV-1238). The session store
 * keeps the text that was closed, so a new announcement shows again without a new key.
 */
export const ANNOUNCEMENT_DISMISS_KEY = "shithead.announcementDismissed";

/** True when this announcement was closed in this session (`stored` is the session value or null). */
export function announcementDismissed(announcement: Announcement | null, stored: string | null): boolean {
  return announcement !== null && stored === announcement.text;
}

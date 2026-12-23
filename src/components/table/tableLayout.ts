/**
 * The three layouts of the felt table: a full-screen phone column, table plus side panel, or the
 * landscape phone (a wide, short window under 1024px: opponents and pile above, your place, hand and
 * keys in one row below).
 */
export type TableLayout = "phone" | "desktop" | "landscape";

export type PanelTab = "chat" | "rules";

/** Desktop is the `lg` breakpoint (min-width 1024px). */
export const DESKTOP_MIN_WIDTH = 1024;

/**
 * A phone held sideways: wider than tall, at most this tall (CSS px). Real devices: iPhone 17 Pro
 * 874x402 (about 874x330 with Safari's bars), Pro Max 956x440, SE and mini 667x375, 812x375,
 * Android 740-915 x 360-412. Tablets and desktops are taller than this or at least 1024 wide.
 */
export const LANDSCAPE_MAX_HEIGHT = 520;

/** Below this height the landscape table no longer fits (hand row, keys and a pile): a rotate notice shows. */
export const LANDSCAPE_MIN_HEIGHT = 300;

/** The window is a phone held sideways: wider than tall, short, and under the desktop width. */
export function isLandscapePhone(width: number, height: number): boolean {
  return width > height && height <= LANDSCAPE_MAX_HEIGHT && width < DESKTOP_MIN_WIDTH;
}

/** A landscape window too short to play in (the table shows a "Rotate your phone" notice). */
export function landscapeTooShort(height: number): boolean {
  return height < LANDSCAPE_MIN_HEIGHT;
}

/** The media query that matches exactly `isLandscapePhone` (orientation landscape is width > height). */
export const LANDSCAPE_QUERY = `(orientation: landscape) and (max-height: ${LANDSCAPE_MAX_HEIGHT}px) and (max-width: ${DESKTOP_MIN_WIDTH - 1}px)`;

/** Desktop wins at 1024px wide and up; else a sideways phone gets the landscape layout; else the phone column. */
export function tableLayoutFor(isDesktop: boolean, landscapePhone = false): TableLayout {
  return isDesktop ? "desktop" : landscapePhone ? "landscape" : "phone";
}

/** The felt table seats at most four players. Rooms are capped at four; the engine itself allows more. */
export const MAX_TABLE_SEATS = 4;

export function fitsTable(seatCount: number): boolean {
  return seatCount <= MAX_TABLE_SEATS;
}

/** The side panel is 320px wide below 1280px of viewport, 360px from there. */
export function panelWidth(viewportWidth: number): 320 | 360 {
  return viewportWidth >= 1280 ? 360 : 320;
}

/**
 * The unread dot shows on Chat while chat is out of sight: the Rules tab is selected or the panel
 * is collapsed to its rail.
 */
export function chatUnreadOnPanel(input: {
  messageCount: number;
  seenCount: number;
  tab: PanelTab;
  collapsed?: boolean;
}): boolean {
  return (input.tab === "rules" || input.collapsed === true) && input.messageCount > input.seenCount;
}

/** Chat counts as read only while it is on screen: the Chat tab of an open panel. */
export function chatVisibleOnPanel(input: { tab: PanelTab; collapsed: boolean }): boolean {
  return input.tab === "chat" && !input.collapsed;
}

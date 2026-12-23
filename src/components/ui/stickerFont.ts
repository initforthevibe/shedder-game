/**
 * The one font class for sticker text: Stamp, Burst and the "Locked in" sticker on the
 * action bar. It is the bold display font for now (the script accent font was removed on
 * 2026-11-14). To bring an accent font back, load it in layout.tsx, add a `--font-ft-*`
 * token in globals.css and change this class; sizes are tuned for Lilita One, so re-check
 * the table size strings (`stamp`, `action.lock`, `showdown.stamp`, `showdown.burstText`).
 */
export const STICKER_FONT = "font-ft-display";

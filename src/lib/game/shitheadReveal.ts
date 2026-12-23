/**
 * The "shithead reveal": a supplied sound file played once on the loser's own device when the
 * loss becomes visible. Only the file's location lives here; the load state machine is shared
 * with the wrong-card sound (`soundFile.ts`) and the Web Audio calls live in `sound.ts`.
 */

/** Static file on the site's own origin. See docs/sounds.md. */
export const SHITHEAD_URL = "/sounds/shithead.mp3";

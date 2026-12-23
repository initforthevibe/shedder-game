/**
 * The pure parts of the "wrong card" sound (the failed last-card flip): where the file lives.
 * The load state machine and the "file or trombone" decision are shared with the shithead
 * reveal and live in `soundFile.ts`; the names here are kept for the wrong-card callers. The
 * Web Audio calls live in `sound.ts`.
 */
import {
  SOUND_FILE_FETCH_TIMEOUT_MS,
  SOUND_FILE_WAIT_MS,
  nextSoundFileLoad,
  soundFileChoice,
  type SoundFileChoice,
  type SoundFileEvent,
  type SoundFileLoad,
} from "./soundFile";

/** Static file on the site's own origin. See docs/sounds.md. */
export const WRONG_CARD_URL = "/sounds/wrong-card.mp3";

/** How long the pay-off waits for a buffer that is still loading before it falls back. */
export const WRONG_CARD_WAIT_MS = SOUND_FILE_WAIT_MS;

/** A request that takes longer than this counts as failed (and is tried again at the next showdown). */
export const WRONG_CARD_FETCH_TIMEOUT_MS = SOUND_FILE_FETCH_TIMEOUT_MS;

export type WrongCardLoad = SoundFileLoad;
export type WrongCardEvent = SoundFileEvent;
export type WrongCardChoice = SoundFileChoice;

export const nextWrongCardLoad = nextSoundFileLoad;
export const wrongCardChoice = soundFileChoice;

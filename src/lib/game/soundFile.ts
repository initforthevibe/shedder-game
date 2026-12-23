/**
 * The pure parts shared by the sounds that are supplied files (the wrong-card sound and the
 * shithead reveal): how long a play may wait for the file, the load state machine and the
 * "file or trombone" decision. The Web Audio calls live in `sound.ts`.
 */

/** How long a play waits for a buffer that is still loading before it falls back. */
export const SOUND_FILE_WAIT_MS = 150;

/** A request that takes longer than this counts as failed (and is tried again at the next warm-up). */
export const SOUND_FILE_FETCH_TIMEOUT_MS = 5000;

/**
 * idle: nothing asked yet. fetching: the request is out. fetched: the bytes are held, not yet
 * decoded (decoding needs an AudioContext, which only exists after a tap). ready: decoded.
 * failed: the request, the status or the decoding went wrong.
 */
export type SoundFileLoad = "idle" | "fetching" | "fetched" | "ready" | "failed";
export type SoundFileEvent = "start" | "fetched" | "decoded" | "error";

/**
 * idle or failed -> fetching on start (a failed load may be tried again at the next warm-up);
 * fetching -> fetched; fetched -> ready; an error from fetching or fetched -> failed. A ready
 * buffer stays ready, and events that make no sense in a state change nothing.
 */
export function nextSoundFileLoad(state: SoundFileLoad, event: SoundFileEvent): SoundFileLoad {
  switch (event) {
    case "start":
      return state === "idle" || state === "failed" ? "fetching" : state;
    case "fetched":
      return state === "fetching" ? "fetched" : state;
    case "decoded":
      return state === "fetched" ? "ready" : state;
    case "error":
      return state === "fetching" || state === "fetched" ? "failed" : state;
  }
}

export type SoundFileChoice = "file" | "trombone" | "wait";

/**
 * What a play does ("trombone" means the sound's own fallback: the sad trombone, or the fanfare
 * for the party blower). A decoded buffer plays the file; a failed load, or a buffer still not ready
 * once the wait is over, plays the sad trombone so the moment is never silent; otherwise keep
 * waiting (until `SOUND_FILE_WAIT_MS` has passed).
 */
export function soundFileChoice(state: SoundFileLoad, waitedOut: boolean): SoundFileChoice {
  if (state === "ready") return "file";
  if (state === "failed") return "trombone";
  return waitedOut ? "trombone" : "wait";
}

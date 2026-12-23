import { isCleanCopyNow } from "@/lib/copy/clean";
import { soundAllowed, type SoundKind } from "./soundGroups";
import { onSoundChange, readSoundPrefs, soundIsOn } from "./soundPref";
import {
  COINS_TRIM,
  CRICKET_FADE_MS,
  EAGLE_TRIM,
  MOMENT_SOUND_URLS,
  NOMINATE_TRIM,
  REWIND_TRIM,
  SLAP_PENALTY_TRIM,
  SOUND_RANK,
  SLAM_TRIM,
  WOW_TRIM,
  remainingDelayMs,
  tapOffsetsS,
  trimPlan,
  type MomentSoundId,
  type Trim,
} from "./momentSounds";
import { PARTY_BLOWER_URL, PARTY_CHEER_TRIM, PARTY_CHEER_URL, pickPartySound } from "./partyBlower";
import { SHITHEAD_URL } from "./shitheadReveal";
import {
  SOUND_FILE_FETCH_TIMEOUT_MS,
  SOUND_FILE_WAIT_MS,
  nextSoundFileLoad,
  soundFileChoice,
  type SoundFileEvent,
  type SoundFileLoad,
} from "./soundFile";
import { WRONG_CARD_URL } from "./wrongCard";

/**
 * Table sounds, synthesized with the Web Audio API (oscillators and filtered noise, no files),
 * except the wrong-card sound, the shithead reveal and the party blower, supplied files loaded lazily by one shared
 * loader (see `createSoundFile`, `playWrongCard`, `playShitheadReveal`, docs/sounds.md).
 * The AudioContext is created lazily, never at module load (server rendering), and only after
 * a tap (`armAudioUnlock`, or a call from a tap handler such as the Sound switch). Every public
 * function is a no-op when sound is off, when AudioContext is missing or when the browser
 * refuses to start audio, and none of them throws.
 */

export type Note = { freq: number; ms: number };

/** A short brass-like fanfare: an ascending arpeggio that ends on a held note. */
export const FANFARE_NOTES: readonly Note[] = [
  { freq: 523.25, ms: 140 },
  { freq: 659.25, ms: 140 },
  { freq: 783.99, ms: 140 },
  { freq: 1046.5, ms: 420 },
  { freq: 783.99, ms: 110 },
  { freq: 1046.5, ms: 700 },
];

/** The classic falling "wah wah wah wahhh". */
export const TROMBONE_NOTES: readonly Note[] = [
  { freq: 311.13, ms: 380 },
  { freq: 293.66, ms: 380 },
  { freq: 277.18, ms: 380 },
  { freq: 233.08, ms: 900 },
];

/** Drum roll hits slow-to-fast: the gap between hits shrinks from maxGapMs to minGapMs. */
export const DRUM_ROLL_HITS = { maxGapMs: 170, minGapMs: 38 } as const;

export function sequenceLengthMs(notes: readonly Note[]): number {
  return notes.reduce((sum, n) => sum + n.ms, 0);
}

/** Start times (ms) of the drum hits for a roll of `ms`. Strictly increasing, accelerating. */
export function drumHitTimes(ms: number): number[] {
  const out: number[] = [];
  if (!(ms > 0)) return out;
  let t = 0;
  while (t < ms) {
    out.push(t);
    const progress = Math.min(1, t / ms);
    t += DRUM_ROLL_HITS.maxGapMs - (DRUM_ROLL_HITS.maxGapMs - DRUM_ROLL_HITS.minGapMs) * progress;
  }
  return out;
}

type Ctor = typeof AudioContext;
let ctx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function ctor(): Ctor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * The existing context, asked to resume if it is suspended. Returns it only when it is running
 * right now, so nothing is scheduled on a context that would play late. It NEVER creates a
 * context: sounds started from timers or broadcasts have no user gesture behind them, so only
 * the unlock-on-gesture path (`armAudioUnlock`) and a direct tap handler (`playBlip`) create one.
 */
function runningContext(kind: SoundKind): AudioContext | null {
  try {
    if (!allowed(kind)) return null;
    if (!ctx) return null;
    // Outside a gesture this may be refused; the next tap resumes it (armAudioUnlock).
    if (needsResume(ctx.state)) void ctx.resume().catch(() => {});
    return ctx.state === "running" ? ctx : null;
  } catch {
    return null;
  }
}

/** Whether this sound may play now: the master switch and its group's switch are on. */
function allowed(kind: SoundKind): boolean {
  return soundAllowed(kind, readSoundPrefs());
}

// Everything still scheduled, so switching Sound (or a group) off or leaving the table can stop it.
const active = new Map<() => void, SoundKind>();
let watching = false;

function track(stop: () => void, kind: SoundKind): () => void {
  if (!watching && typeof window !== "undefined") {
    watching = true;
    // Switching the master or a group off stops what that switch covers at once.
    onSoundChange(() => {
      for (const [s, k] of [...active]) {
        if (allowed(k)) continue;
        try {
          s();
        } catch {
          // already stopped
        }
        active.delete(s);
      }
    });
  }
  active.set(stop, kind);
  return () => {
    active.delete(stop);
    stop();
  };
}

/** Stops every sound still playing or scheduled (Sound switched off, table left). Never throws. */
export function stopAllSound(): void {
  for (const stop of [...active.keys()]) {
    try {
      stop();
    } catch {
      // already stopped
    }
  }
  active.clear();
}

/**
 * Whether a context in this state should be asked to resume: "suspended" (never started, or
 * paused by the browser) and "interrupted" (iOS: lock screen, a call, a notification, switching
 * apps). Not "running" and not "closed".
 */
export function needsResume(state: string): boolean {
  return state !== "running" && state !== "closed";
}

/** Whether the last unlock check saw the context running (so the warm-up fires once per wake-up). */
let wasRunning = false;

/**
 * Creates and resumes the context on a real user gesture anywhere on the page: a pointer
 * release, touch end, click or key press (`pointerdown` does not count as a gesture on touch
 * screens). iOS can interrupt a running context at any time and only a gesture may resume it, so
 * the listeners stay for the page's life: every real tap resumes the context when it is not
 * running (`needsResume`), and a tap that wakes it also plays a one-sample silent buffer (older
 * iOS only unlocks Web Audio once something has played inside a gesture). The silent switch is
 * respected: nothing here changes the audio session. Nothing is created while Sound is off.
 * Returns a cleanup function. Safe to call on the server.
 */
export function armAudioUnlock(): () => void {
  if (typeof window === "undefined") return () => {};
  const events = ["pointerup", "touchend", "click", "keydown"] as const;
  const off = () => events.forEach((e) => window.removeEventListener(e, unlock, true));
  const announce = () => {
    if (wasRunning) return;
    wasRunning = true;
    unlockedListeners.forEach((l) => l());
  };
  function unlock(e?: Event) {
    try {
      // Only a real user gesture may create or resume the context (a scripted click is not one).
      if (e && e.isTrusted === false) return;
      if (!soundIsOn()) return;
      const C = ctor();
      if (!C) return off();
      if (!ctx) ctx = new C();
      const c = ctx;
      if (!needsResume(c.state)) {
        if (c.state === "running") announce();
        return;
      }
      wasRunning = false;
      playSilentSample(c);
      void c
        .resume()
        .then(() => {
          if (c.state === "running") announce();
        })
        .catch(() => {});
    } catch {
      // the browser refused: stay silent until the next tap
    }
  }
  events.forEach((e) => window.addEventListener(e, unlock, true));
  return off;
}

/** One silent sample, inside the gesture: iOS's old unlock trick, harmless elsewhere. */
function playSilentSample(c: AudioContext): void {
  try {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(1, 1, 22050);
    src.connect(c.destination);
    src.start(0);
  } catch {
    // nothing to unlock with: the resume alone may still do
  }
}

const unlockedListeners = new Set<() => void>();

/**
 * Fetches the moment sounds as soon as audio is unlocked (a tap has made the context run)
 * and Sound is on, again when Sound is switched on later. Call it when a game table mounts.
 * Returns a cleanup function. Safe to call on the server.
 */
export function armMomentWarmup(): () => void {
  if (typeof window === "undefined") return () => {};
  let started = false;
  const go = () => {
    if (started || !soundIsOn() || !ctx || ctx.state !== "running") return;
    started = true;
    void warmMomentSounds().then(() => {
      started = false; // a failed file may be tried again at the next trigger
    });
  };
  go();
  unlockedListeners.add(go);
  const off = onSoundChange(go);
  return () => {
    unlockedListeners.delete(go);
    off();
  };
}

function noise(c: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== c.sampleRate) {
    const len = Math.floor(c.sampleRate * 0.25);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    noiseBuffer = buf;
  }
  return noiseBuffer;
}

/** A drum roll of about `ms`, building in speed and volume. Returns a function that stops it. */
export function playDrumRoll(ms: number): () => void {
  const c = runningContext("drumRoll");
  if (!c) return () => {};
  cutBelow(SOUND_RANK.showdown);
  try {
    const master = c.createGain();
    master.connect(c.destination);
    const t0 = c.currentTime + 0.02;
    const sources: AudioScheduledSourceNode[] = [];
    for (const hit of drumHitTimes(ms)) {
      const at = t0 + hit / 1000;
      const progress = hit / ms;
      const src = c.createBufferSource();
      src.buffer = noise(c);
      const filter = c.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 180 + 120 * progress;
      filter.Q.value = 0.9;
      const g = c.createGain();
      const peak = 0.12 + 0.3 * progress;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.09);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(at);
      src.stop(at + 0.1);
      sources.push(src);
    }
    const last = sources[sources.length - 1];
    const release = track(() => {
      try {
        master.gain.cancelScheduledValues(c.currentTime);
        master.gain.setValueAtTime(0, c.currentTime);
        for (const s of sources) {
          try { s.stop(); } catch { /* already stopped */ }
        }
        master.disconnect();
      } catch {
        // nothing to stop
      }
    }, "drumRoll");
    // Untrack it when it ends by itself.
    if (last) {
      last.onended = () => {
        master.disconnect();
        release();
      };
    }
    return release;
  } catch {
    return () => {};
  }
}

function playNotes(
  notes: readonly Note[],
  type: OscillatorType,
  peak: number,
  slide: number,
  kind: SoundKind,
  c = runningContext(kind),
) {
  if (!c) return;
  try {
    let at = c.currentTime + 0.02;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2400;
    lp.connect(c.destination);
    const oscs: OscillatorNode[] = [];
    for (const n of notes) {
      const len = n.ms / 1000;
      const osc = c.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(n.freq, at);
      if (slide) osc.frequency.linearRampToValueAtTime(n.freq * slide, at + len);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.025);
      g.gain.setValueAtTime(peak, at + Math.max(0.03, len - 0.08));
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(g);
      g.connect(lp);
      osc.start(at);
      osc.stop(at + len + 0.02);
      oscs.push(osc);
      at += len;
    }
    const lastOsc = oscs[oscs.length - 1];
    const release = track(() => {
      for (const o of oscs) {
        try { o.stop(); } catch { /* already stopped */ }
      }
      lp.disconnect();
    }, kind);
    // Untrack it when it ends by itself.
    if (lastOsc) {
      lastOsc.onended = () => {
        lp.disconnect();
        release();
      };
    }
  } catch {
    // the browser refused: stay silent
  }
}

/** The stand-in for the party blower (Reminders) when its file is not ready in time. */
export function playFanfare(): void {
  cutBelow(SOUND_RANK.showdown);
  playNotes(FANFARE_NOTES, "sawtooth", 0.16, 0, "fanfareStandIn");
}

/** The sad trombone: the stand-in for the wrong-card sound (Effects) or the shithead reveal (Reminders). */
export function playSadTrombone(kind: "trombone" | "tromboneStandIn" = "trombone"): void {
  cutBelow(SOUND_RANK.showdown);
  playNotes(TROMBONE_NOTES, "sawtooth", 0.17, 0.97, kind);
}

/**
 * A supplied sound file with its own lazy load and its own fallback sound (the sad trombone, or the fanfare for the party blower): fetched once (bytes kept), decoded once a context
 * exists, kept for the page's life. The wrong-card sound and the shithead reveal each get one;
 * the state machine (`soundFile.ts`) and this code are shared.
 */
function createSoundFile(
  url: string,
  kind: SoundKind,
  fallback: (() => void) | null,
  opts: { trim?: Trim; rank?: number; cuttable?: boolean; lowPriority?: boolean; noCut?: boolean; rebase?: boolean } = {},
) {
  let load: SoundFileLoad = "idle";
  let bytes: ArrayBuffer | null = null;
  let buffer: AudioBuffer | null = null;
  let decoding = false;
  const waiters = new Set<() => void>();
  // Playbacks of this file that can be faded out (the cricket and the nominate sound).
  const fades = new Set<() => void>();

  function event(e: SoundFileEvent): void {
    const next = nextSoundFileLoad(load, e);
    if (next === load) return;
    load = next;
    for (const w of [...waiters]) w();
  }

  /** Decodes the held bytes with the existing context, if there is one. Never creates a context. */
  function decode(): void {
    if (load !== "fetched" || !bytes || !ctx || decoding) return;
    const held = bytes;
    decoding = true;
    void ctx
      .decodeAudioData(held)
      .then((buf) => {
        if (!buf) throw new Error(`${url} decode gave nothing`);
        buffer = buf;
        bytes = null;
        event("decoded");
      })
      .catch(() => {
        bytes = null;
        event("error");
      })
      .finally(() => {
        decoding = false;
      });
  }

  /**
   * Starts fetching the file (same origin, one request, 5 s timeout) unless it is already
   * fetched or on its way, and does nothing while Sound is off. It keeps the bytes and never
   * creates an AudioContext (this may run outside a tap); the bytes are decoded at once if a
   * context already exists, otherwise at the first play. Never throws; a failed load is
   * retried at the next call.
   */
  function warm(): Promise<void> {
    try {
      if (!allowed(kind) || typeof fetch !== "function") return Promise.resolve();
      if (nextSoundFileLoad(load, "start") === load) return Promise.resolve();
      event("start");
      const signal =
        typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(SOUND_FILE_FETCH_TIMEOUT_MS)
          : undefined;
      const init: RequestInit & { priority?: string } = {};
      if (signal) init.signal = signal;
      if (opts.lowPriority) init.priority = "low";
      return fetch(url, init)
        .then((res) => {
          if (!res.ok) throw new Error(`${url} ${res.status}`);
          return res.arrayBuffer();
        })
        .then((b) => {
          bytes = b;
          event("fetched");
          decode();
        })
        .catch(() => event("error"));
    } catch {
      event("error");
      return Promise.resolve();
    }
  }

  function playBuffer(c: AudioContext, buf: AudioBuffer, startAt: number = 0): void {
    try {
      // A sound starting cuts off the lower-ranked sounds that can be cut (see SOUND_RANK).
      if (!opts.noCut) cutBelow(opts.rank ?? SOUND_RANK.showdown); // the tap is a base layer and cuts nothing; the wrong-card, shithead and party sounds rank with the showdown
      if (opts.cuttable) fadeOut(); // a repeat replaces the earlier playback of the same file
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      const level = 0.9;
      g.gain.value = level;
      src.connect(g);
      g.connect(c.destination);
      const plan = trimPlan(buf.duration * 1000, opts.trim ?? null);
      // Started on the audio clock (never in the past), so a later start is exact even in a hidden tab.
      const now = Math.max(c.currentTime, startAt);
      if (opts.trim && plan.fadeS > 0) {
        // Trim and fade done in code with the gain node; the file itself is not edited.
        g.gain.setValueAtTime(level, now);
        g.gain.setValueAtTime(level, now + plan.fadeStartS);
        g.gain.linearRampToValueAtTime(0, now + plan.playS);
      }
      let fade: (() => void) | null = null;
      const release = track(() => {
        if (fade) fades.delete(fade);
        try { src.stop(); } catch { /* already stopped */ }
        g.disconnect();
      }, kind);
      if (opts.cuttable) {
        fade = () => {
          try {
            const t = c.currentTime;
            g.gain.cancelScheduledValues(t);
            g.gain.setValueAtTime(g.gain.value, t);
            g.gain.linearRampToValueAtTime(0, t + CRICKET_FADE_MS / 1000);
            src.stop(t + CRICKET_FADE_MS / 1000 + 0.02);
          } catch {
            // already stopped
          }
        };
        fades.add(fade);
      }
      src.onended = () => release();
      // Started on the audio clock (never in the past), so a later start is exact even in a hidden tab.
      const when = now;
      if (opts.trim) src.start(when, 0, plan.playS);
      else src.start(when);
    } catch {
      // the browser refused: stay silent
    }
  }

  /**
   * Plays the file. If the file failed to load or decode, or is not ready within
   * `SOUND_FILE_WAIT_MS` of the call, plays the fallback sound instead, so the moment is never
   * silent. A no-op when Sound is off or audio is unavailable; never throws, and `stopAllSound`
   * stops it (also while it still waits).
   */
  function play(offsetS: number = 0): void {
    try {
      const c = runningContext(kind);
      if (!c) return;
      const startAt = c.currentTime + offsetS;
      const first = soundFileChoice(load, false);
      if (first === "file" && buffer) return playBuffer(c, buffer, startAt);
      // The fallback sounds start at their own offset too, measured from the original start
      // (`startAt`), not from when the wait ended: only what is left of the offset is waited (a
      // plain timer, a synthesized sound starts when called; at once when nothing is left).
      const runFallback = () => {
        if (!fallback) return;
        const wait = remainingDelayMs(startAt, c.currentTime);
        if (wait <= 0) return fallback();
        let stop: () => void = () => {};
        const t = setTimeout(() => {
          stop();
          if (allowed(kind)) fallback();
        }, wait);
        stop = track(() => clearTimeout(t), kind);
      };
      if (first === "trombone") return runFallback();

      // Not decoded yet: start the fetch if nothing did, decode what is held, then wait a moment.
      warm();
      decode();
      let settled = false;
      const forget = track(() => {
        settled = true;
        clearTimeout(timer);
        waiters.delete(onChange);
      }, kind);
      const settle = (waitedOut: boolean) => {
        if (settled) return;
        const choice = soundFileChoice(load, waitedOut);
        if (choice === "wait") return;
        settled = true;
        forget(); // also clears the timer and the waiter
        if (!allowed(kind)) return;
        if (choice === "file" && buffer) playBuffer(c, buffer, opts.rebase ? c.currentTime + offsetS : startAt);
        else runFallback();
      };
      const onChange = () => settle(false);
      waiters.add(onChange);
      const timer = setTimeout(() => settle(true), SOUND_FILE_WAIT_MS + Math.max(0, offsetS) * 1000);
      if (opts.cuttable) {
        // A cuttable sound cut off while it still waits for its file never starts.
        const cancel = () => {
          fades.delete(cancel);
          forget(); // sets `settled`, clears the timer and the waiter, and untracks the wait
        };
        fades.add(cancel);
      }
    } catch {
      // stay silent
    }
  }

  /** Fades out every playback of this file still running (the cricket, the nominate sound); a wait is cancelled too. */
  function fadeOut(): void {
    for (const f of [...fades]) f();
    fades.clear();
  }

  return { warm, play, fadeOut };
}

// Each stand-in belongs to the group of the sound it stands in for.
const wrongCardSound = createSoundFile(WRONG_CARD_URL, "wrongCard", () => playSadTrombone("trombone"));
const shitheadSound = createSoundFile(SHITHEAD_URL, "shithead", () => playSadTrombone("tromboneStandIn"));
const partyBlowerSound = createSoundFile(PARTY_BLOWER_URL, "partyBlower", () => playFanfare());
const partyCheerSound = createSoundFile(PARTY_CHEER_URL, "partyCheer", () => playFanfare(), { trim: PARTY_CHEER_TRIM });
// The moment sounds have no synthesized stand-in: not ready in time means silence.
const momentSounds: Record<MomentSoundId, ReturnType<typeof createSoundFile>> = {
  boom: createSoundFile(MOMENT_SOUND_URLS.boom, "boom", null, { rank: SOUND_RANK.boom, lowPriority: true }),
  faaah: createSoundFile(MOMENT_SOUND_URLS.faaah, "faaah", null, { rank: SOUND_RANK.faaah, lowPriority: true }),
  wow: createSoundFile(MOMENT_SOUND_URLS.wow, "wow", null, { trim: WOW_TRIM, rank: SOUND_RANK.wow, lowPriority: true }),
  // Someone takes the pile (0.8 s, played whole).
  swiper: createSoundFile(MOMENT_SOUND_URLS.swiper, "swiper", null, { rank: SOUND_RANK.swiper, lowPriority: true }),
  nominate: createSoundFile(MOMENT_SOUND_URLS.nominate, "nominate", null, {
    trim: NOMINATE_TRIM,
    rank: SOUND_RANK.nominate,
    cuttable: true,
    lowPriority: true,
  }),
  correct: createSoundFile(MOMENT_SOUND_URLS.correct, "correct", null, { rank: SOUND_RANK.correct, lowPriority: true }),
  duck: createSoundFile(MOMENT_SOUND_URLS.duck, "duck", null, { rank: SOUND_RANK.duck, lowPriority: true }),
  turnStart: createSoundFile(MOMENT_SOUND_URLS.turnStart, "turnStart", null, { rank: SOUND_RANK.turnStart, lowPriority: true }),
  eagle: createSoundFile(MOMENT_SOUND_URLS.eagle, "eagle", null, { trim: EAGLE_TRIM, rank: SOUND_RANK.eagle, lowPriority: true }),
  slapBell: createSoundFile(MOMENT_SOUND_URLS.slapBell, "slapBell", null, { rank: SOUND_RANK.slapBell, lowPriority: true }),
  slapPenalty: createSoundFile(MOMENT_SOUND_URLS.slapPenalty, "slapPenalty", null, { trim: SLAP_PENALTY_TRIM, rank: SOUND_RANK.slapPenalty, lowPriority: true }),
  scratch: createSoundFile(MOMENT_SOUND_URLS.scratch, "scratch", null, { rank: SOUND_RANK.scratch, lowPriority: true }),
  rewind: createSoundFile(MOMENT_SOUND_URLS.rewind, "rewind", null, { trim: REWIND_TRIM, rank: SOUND_RANK.rewind, lowPriority: true }),
  shuffle: createSoundFile(MOMENT_SOUND_URLS.shuffle, "shuffle", null, { rank: SOUND_RANK.shuffle, lowPriority: true }),
  buzzer: createSoundFile(MOMENT_SOUND_URLS.buzzer, "buzzer", null, { rank: SOUND_RANK.buzzer, lowPriority: true }),
  coins: createSoundFile(MOMENT_SOUND_URLS.coins, "coins", null, { trim: COINS_TRIM, rank: SOUND_RANK.coins, lowPriority: true }),
  cricket: createSoundFile(MOMENT_SOUND_URLS.cricket, "cricket", null, {
    rank: SOUND_RANK.cricket,
    cuttable: true,
    lowPriority: true,
  }),
  // The table slam at the reveal of a last face-down card: first 1.2 s, rank of the showdown sounds.
  slam: createSoundFile(MOMENT_SOUND_URLS.slam, "slam", null, { trim: SLAM_TRIM, rank: SOUND_RANK.showdown, lowPriority: true }),
  // A light base layer (0.17 s): it cuts nothing and nothing cuts it.
  // `rebase`: a tap whose file arrives late starts its spacing from when playback can actually
  // start, so the taps of a batch do not bunch. The outcome sounds (wrong card, party blower)
  // keep the original anchor instead: their point is the fixed gap after the slam.
  tap: createSoundFile(MOMENT_SOUND_URLS.tap, "tap", null, { noCut: true, lowPriority: true, rebase: true }),
  // Opening an in-game menu (0.5 s): your device only; it cuts nothing and nothing cuts it.
  click: createSoundFile(MOMENT_SOUND_URLS.click, "click", null, { noCut: true, lowPriority: true }),
  // A player announces their last card (1.2 s, played whole).
  knock: createSoundFile(MOMENT_SOUND_URLS.knock, "knock", null, { rank: SOUND_RANK.knock, lowPriority: true }),
};

/**
 * A sound of `rank` is starting: the cricket always gives way (any other sound cuts it), the
 * nominate sound only to a higher-ranked one. Both fade out.
 */
function cutBelow(rank: number): void {
  if (rank > SOUND_RANK.cricket) momentSounds.cricket.fadeOut();
  if (rank > SOUND_RANK.nominate) momentSounds.nominate.fadeOut();
}

/** Fades out the nominate sound if it is playing (the nominated player answered or ate). */
export function stopNominate(): void {
  momentSounds.nominate.fadeOut();
}

/** Fades out the cricket if it is playing or waiting. Any other sound starting calls this. */
export function stopCricket(): void {
  momentSounds.cricket.fadeOut();
}

/** Starts fetching one moment sound (never creates an audio context; no-op with Sound off). */
export function warmMomentSound(id: MomentSoundId): Promise<void> {
  return momentSounds[id].warm();
}

/**
 * Plays one moment sound (boom, faaah, wow, nominate, correct or the cricket). Silent if its file is not
 * ready within 150 ms, with Sound off or without audio; never throws. `stopAllSound` stops it.
 */
export function playMomentSound(id: MomentSoundId): void {
  momentSounds[id].play();
}

/** Whether the table slam may play now (Sound and Effects on): the outcome sound then waits for it. */
export function slamAllowed(): boolean {
  return allowed("slam");
}

/**
 * Plays `count` taps (a card landing on the pile), the first at once and the rest
 * `TAP_SPACING_MS` apart. Silent without a ready file, with Sound or Effects off, or without a
 * running audio context; never throws; `stopAllSound` cancels the taps still to come.
 */
export function playTaps(count: number): void {
  try {
    // Each tap is a buffer source started on the audio clock at its offset (no timers, so a hidden
    // tab does not bunch them); `stopAllSound` stops the sources, also those not yet sounding.
    for (const offsetS of tapOffsetsS(count)) momentSounds.tap.play(offsetS);
  } catch {
    // stay silent
  }
}

// The tap first: it is the most frequent sound and your own swaps play it right at the start of a
// game, before the others have arrived.
const MOMENT_ORDER: readonly MomentSoundId[] = ["tap", "click", "boom", "faaah", "wow", "swiper", "nominate", "correct", "duck", "turnStart", "eagle", "slapBell", "slapPenalty", "scratch", "rewind", "shuffle", "buzzer", "coins", "cricket", "slam", "knock"];

/** Fetches the moment files one after another (low priority, never in parallel). */
export async function warmMomentSounds(): Promise<void> {
  for (const id of MOMENT_ORDER) await momentSounds[id].warm();
}

/** Starts fetching `/sounds/wrong-card.mp3`. Call it when a showdown starts. See `createSoundFile`. */
export function warmWrongCard(): void {
  wrongCardSound.warm();
}

/** The failed last-card flip: plays the wrong-card file, or the sad trombone as the fallback. */
export function playWrongCard(offsetS: number = 0): void {
  wrongCardSound.play(offsetS);
}

/** Starts fetching `/sounds/shithead.mp3`. Call it when you are one of the last two players in. */
export function warmShitheadReveal(): void {
  if (isCleanCopyNow()) return; // clean copy plays the trombone, no file needed
  shitheadSound.warm();
}

/** Starts fetching both party files (blower and cheer). Call it when going out may be near. */
export function warmPartyBlower(): void {
  partyBlowerSound.warm();
  partyCheerSound.warm();
}

/**
 * The party sound for going out and winning: the blower, or for the winner only the crowd cheer, picked at random
 * (`pickPartySound`), or the synthesized fanfare as the fallback. Same rules as `playWrongCard`.
 */
export function playPartyBlower(offsetS: number = 0, winner: boolean = false): void {
  (pickPartySound(winner) === "cheer" ? partyCheerSound : partyBlowerSound).play(offsetS);
}

/**
 * The shithead reveal: plays the supplied file once for the loser, or the sad trombone as the
 * fallback. Same rules as `playWrongCard`.
 */
export function playShitheadReveal(): void {
  // Clean copy (the Shedder wrapper): the recording is spoken, so it is skipped and the sad
  // trombone stand-in plays instead (same Reminders group, same rules).
  if (isCleanCopyNow()) {
    playSadTrombone("tromboneStandIn");
    return;
  }
  shitheadSound.play();
}

/**
 * The menu click: opening the table menu, the chat sheet, the emote panel or the Hand panel (not
 * closing), and pressing Done swapping. Call it from the tap that opens it. Silent with Sound or Effects off, or if the file
 * is not ready (it is fetched with the moment sounds after the first tap); never throws.
 */
export function playMenuClick(): void {
  try {
    momentSounds.click.play(0);
  } catch {
    // stay silent
  }
}

/** A short confirmation blip (the Sound switch plays it when switched on). */
export function playBlip(): void {
  const notes = [{ freq: 880, ms: 70 }, { freq: 1320, ms: 110 }];
  try {
    if (!soundIsOn()) return;
    const C = ctor();
    if (!C) return;
    // This runs inside a tap, so a first context may still be waking up: wait for it.
    if (!ctx) ctx = new C();
    const c = ctx;
    if (c.state === "running") return playNotes(notes, "triangle", 0.14, 0, "blip", c);
    void c.resume().then(() => {
      if (c.state === "running") playNotes(notes, "triangle", 0.14, 0, "blip", c);
    }).catch(() => {});
  } catch {
    // the browser refused: stay silent
  }
}

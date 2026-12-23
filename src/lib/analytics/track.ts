import type { AnalyticsEvents, EventName } from "./events";

/** What track() talks to. Set by initAnalytics only when a PostHog key exists. */
export interface Sink {
  capture: (name: string, props?: Record<string, unknown>) => void;
  captureException: (error: unknown) => void;
}

/** Events fired while the PostHog chunk is still loading; more than this are dropped. */
const MAX_EARLY = 20;

type Early = { name: string; props: Record<string, unknown> | undefined };

let sink: Sink | null = null;
let pending = false;
let early: Early[] = [];

/** Init has started (a key exists) but the SDK is not loaded yet: track() buffers from now on. */
export function beginInit(): void {
  pending = true;
}

/** Init failed: forget the buffer; track() goes back to being a no-op. */
export function abortInit(): void {
  pending = false;
  early = [];
}

/** The SDK is ready: flush what was buffered, in order, then send everything directly. */
export function setSink(next: Sink): void {
  sink = next;
  pending = false;
  const queued = early;
  early = [];
  for (const event of queued) {
    try {
      next.capture(event.name, event.props);
    } catch {
      // analytics must never break the app
    }
  }
}

export function resetSink(): void {
  sink = null;
  pending = false;
  early = [];
}

type Args<N extends EventName> = AnalyticsEvents[N] extends undefined ? [] : [props: AnalyticsEvents[N]];

/**
 * The only way call sites report an event. A no-op when analytics is off (no key, server render,
 * tests); while init is pending it keeps up to 20 events and sends them once PostHog is ready. It
 * never throws into the caller.
 */
export function track<N extends EventName>(name: N, ...args: Args<N>): void {
  const props = args[0] as Record<string, unknown> | undefined;
  if (!sink) {
    if (pending && early.length < MAX_EARLY) early.push({ name, props });
    return;
  }
  try {
    sink.capture(name, props);
  } catch {
    // analytics must never break the app
  }
}

/** Reports a caught error (error boundaries). Same inert rules as track(), without buffering. */
export function captureError(error: unknown): void {
  if (!sink) return;
  try {
    sink.captureException(error);
  } catch {
    // analytics must never break the app
  }
}

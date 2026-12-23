// Live move latency measurement (DEV-557 step 1). Pure helpers plus one reporter. Numbers only,
// rounded to 10 ms; never an id, a name or a room. See
// docs/superpowers/specs/2026-11-17-live-latency-measure-design.md.
import { track } from "./track";

/** At most one in three timings is reported. */
export const LATENCY_SAMPLE_RATE = 1 / 3;

/** Rounds a duration to the nearest 10 ms; null for anything that is not a finite, non-negative number. */
export function roundTo10(ms: number | null | undefined): number | null {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms < 0) return null;
  return Math.round(ms / 10) * 10;
}

/** Reads `total;dur=` (ms) from a `Server-Timing` header value, or null. */
export function parseServerTimingTotal(header: string | null | undefined): number | null {
  if (!header) return null;
  for (const metric of header.split(",")) {
    const [name, ...params] = metric.trim().split(";");
    if (name.trim() !== "total") continue;
    for (const p of params) {
      const [key, value] = p.trim().split("=");
      if (key === "dur" && value !== undefined) {
        const n = Number(value.replace(/"/g, ""));
        return Number.isFinite(n) && n >= 0 ? n : null;
      }
    }
  }
  return null;
}

/** True for one call in three, from an injectable random source in [0, 1). */
export function shouldSample(random: () => number = Math.random): boolean {
  return random() < LATENCY_SAMPLE_RATE;
}

export interface MoveTiming {
  kind: "own" | "remote";
  /** Own move: fetch start to response. */
  actionMs?: number | null;
  /** Own move: the server's own `total` for that request. */
  serverMs?: number | null;
  /** Own move: sent to view set. Remote: broadcast received to view set. */
  viewMs?: number | null;
  /** Remote move: how the view arrived: pushed on the private topic (no fetch) or fetched. */
  via?: "push" | "fetch";
}

type TimingProps = { kind: "own" | "remote"; action_ms?: number; server_ms?: number; view_ms?: number; via?: "push" | "fetch" };

/** The event properties for a timing: only numbers that exist, rounded, plus the kind. */
export function moveTimingProps(t: MoveTiming): TimingProps {
  const out: TimingProps = { kind: t.kind };
  const a = roundTo10(t.actionMs);
  const s = roundTo10(t.serverMs);
  const v = roundTo10(t.viewMs);
  if (a !== null) out.action_ms = a;
  if (s !== null) out.server_ms = s;
  if (v !== null) out.view_ms = v;
  if (t.via === "push" || t.via === "fetch") out.via = t.via;
  return out;
}

/** Reports a sampled `live_move_timing`. Never throws. */
export function reportMoveTiming(t: MoveTiming, random: () => number = Math.random): void {
  try {
    if (!shouldSample(random)) return;
    const props = moveTimingProps(t);
    if (props.action_ms === undefined && props.view_ms === undefined) return;
    track("live_move_timing", props);
  } catch {
    // measurement must never break a move
  }
}

// Pure helper that records named phases of a request and formats a `Server-Timing` header value
// (https://www.w3.org/TR/server-timing/). No Next, Supabase or React imports. The clock is
// injectable so tests are deterministic.

export interface ServerTimer {
  /** Runs `fn`, adds its elapsed time to phase `name` (also when it throws), returns its result. */
  time<T>(name: string, fn: () => Promise<T> | T): Promise<T>;
  /** Adds a measured duration (ms) to phase `name`. */
  add(name: string, ms: number): void;
  /** `load;dur=12.3, persist;dur=40, total;dur=90`: phases in first-seen order, then total. */
  header(): string;
}

const NAME = /^[A-Za-z0-9_]+$/;

export function formatServerTiming(entries: { name: string; ms: number }[]): string {
  return entries
    .filter((e) => NAME.test(e.name) && Number.isFinite(e.ms))
    .map((e) => `${e.name};dur=${(Math.round(Math.max(0, e.ms) * 10) / 10).toString()}`)
    .join(", ");
}

export function createServerTimer(now: () => number = () => performance.now()): ServerTimer {
  const start = now();
  const phases = new Map<string, number>();
  const add = (name: string, ms: number) => {
    phases.set(name, (phases.get(name) ?? 0) + ms);
  };
  return {
    add,
    async time(name, fn) {
      const t = now();
      try {
        return await fn();
      } finally {
        add(name, now() - t);
      }
    },
    header() {
      const entries = [...phases].map(([name, ms]) => ({ name, ms }));
      entries.push({ name: "total", ms: now() - start });
      return formatServerTiming(entries);
    },
  };
}

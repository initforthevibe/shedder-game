"use client";

import { useCallback, useRef, useState } from "react";

/**
 * An in-flight latch for a send button. `run(fn)` ignores a second call while the first is
 * still going (the ref flips synchronously, so a fast double tap cannot slip through the
 * render that would have disabled the button), and `pending` drives the disabled look. It
 * releases when `fn` settles or rejects (try/finally), so a failed send can be tried again.
 * The logic is the pure `latchRun`, which the test drives.
 */
export async function latchRun(
  latch: { inFlight: boolean },
  setPending: (pending: boolean) => void,
  fn: () => Promise<void>,
): Promise<void> {
  if (latch.inFlight) return;
  latch.inFlight = true;
  setPending(true);
  try {
    await fn();
  } finally {
    latch.inFlight = false;
    setPending(false);
  }
}

export function useSendLatch() {
  const latch = useRef({ inFlight: false });
  const [pending, setPending] = useState(false);
  const run = useCallback((fn: () => Promise<void>) => latchRun(latch.current, setPending, fn), []);
  return { pending, run };
}

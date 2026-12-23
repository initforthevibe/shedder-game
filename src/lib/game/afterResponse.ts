import { after } from "next/server";

/**
 * Lets `task` (already started) finish after the response has gone out, keeping the function
 * alive until it settles (`after()` from next/server). Outside a request scope (unit tests,
 * scripts) `after()` throws; then it simply waits for the task, so nothing is ever dropped.
 * The task must not throw (a broadcast logs its own failure).
 */
export async function finishAfterResponse(task: Promise<unknown>): Promise<void> {
  try {
    after(() => task);
  } catch {
    await task;
  }
}

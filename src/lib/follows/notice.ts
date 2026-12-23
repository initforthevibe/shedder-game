import type { FollowOutcome } from "./client";

/** The one fixed sentence shown when a follow or unfollow did not go through. Never server text. */
export function followNotice(outcome: Exclude<FollowOutcome, "ok">): string {
  switch (outcome) {
    case "limit":
      return "You are following the most players you can (500). Unfollow someone first.";
    case "gone":
      return "You can only follow players you have played with.";
    case "error":
      return "That did not work. Try again in a moment.";
  }
}

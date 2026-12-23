// Where finishing the welcome steps sends the player. Pure: no Next, React or Supabase imports.

import { withNext } from "./nextPath";

/**
 * A shared invite lands on a room or a league page (/room/<id>, /leagues/<id>, /leagues/join?code=):
 * a player who signed up through one goes there once the welcome steps are done (DEV-589).
 */
export function isInviteLanding(next: string): boolean {
  return next.startsWith("/room/") || next.startsWith("/leagues/");
}

/**
 * `next` must already be validated with `safeNextPath`. A room or league invite wins over
 * "Start a league" (deliberate). The "You're in" screen is only for a successful save: when the save failed
 * the player goes straight to their destination, so they are never shown onboarding again
 * with a false success message.
 */
export function finishDestination(input: { next: string; startLeague: boolean; saved: boolean }): string {
  const { next, startLeague, saved } = input;
  if (isInviteLanding(next)) return next;
  if (startLeague) return "/leagues/new";
  if (!saved) return next;
  return withNext("/welcome?step=done", next);
}

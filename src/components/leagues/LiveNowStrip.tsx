"use client";

import { useLiveNow } from "@/lib/rail/useLiveNow";
import { LiveNowView } from "./LiveNowView";

/**
 * The live "Live now" strip of a league page. Fetches the list, polls while the tab is visible and
 * shows nothing for anything but a list with a game in it: not for a 401, 404 or 429 (the API's
 * uniform "not for you"), nor an empty league.
 *
 * `isMember` turns it on for members. `outsider` turns it on for a signed-in non-member of a league
 * that may be public: the API decides (it answers 404 unless the league is public and confirmed
 * watching), so the strip asks and stays absent on any refusal, with no error on screen. Pass
 * `outsider` only for a viewer who is not a member, never to make a member's strip behave differently.
 */
export function LiveNowStrip({
  leagueId,
  viewerId,
  isMember,
  outsider = false,
}: {
  leagueId: string;
  viewerId: string;
  isMember: boolean;
  outsider?: boolean;
}) {
  const enabled = isMember || outsider;
  const games = useLiveNow(leagueId, enabled);
  if (!enabled || !games) return null;
  return <LiveNowView leagueId={leagueId} games={games} viewerId={viewerId} />;
}

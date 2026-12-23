import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { withNext } from "@/lib/auth/nextPath";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/game/api";
import { getLeagueDetail } from "@/lib/game/leagues";
import RailApp from "@/components/rail/RailApp";
import type { PlayerInfo } from "@/lib/game/playerInfo";
import { railSourceOf } from "@/lib/rail/liveStrip";

// A watch link names a live game: never hand it on in a Referer header, never index it.
export const metadata: Metadata = { title: "On the rail", referrer: "no-referrer", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Watching a league game from the rail (DEV-600). Thin: a signed-out visitor goes to sign-in and
 * comes back here; a malformed id or an unknown league gets the felt 404, the
 * same as a game that does not exist. Whether the viewer may watch the game (a member, or a guest of
 * a public league that confirmed it; rail on, live, every player a member, the viewer caps) is decided by `GET /api/games/[id]/rail`, which the screen opens.
 * The league's members only supply names and pictures for the seats.
 */
export default async function WatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; gameId: string }>;
  searchParams: Promise<{ src?: string | string[] }>;
}) {
  const { id, gameId } = await params;
  const { src } = await searchParams;
  if (!UUID.test(id) || !UUID.test(gameId)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(withNext("/login", `/leagues/${id}/watch/${gameId}`));

  // Not a member is no longer a 404 here: a signed-in guest may watch a public league's rail. Whether
  // this viewer may watch THIS game is decided by `GET /api/games/[id]/rail` (one uniform 404 for
  // everything else, which the screen shows as "Nothing to watch here"), not by this page.
  const result = await getLeagueDetail(createServiceClient(), id, user.id);
  if (result.status !== 200) notFound();
  const guest = !result.data.isMember;

  const players: PlayerInfo[] = result.data.members
    .filter((m): m is typeof m & { profileId: string } => m.profileId !== null)
    .map((m) => ({ profile_id: m.profileId, display_name: m.displayName, avatar: m.avatar }));

  return (
    <RailApp
      leagueId={id}
      gameId={gameId}
      players={players}
      currentUserId={user.id}
      audience={guest ? "guest" : "member"}
      source={guest ? "public_league" : railSourceOf(src)}
    />
  );
}

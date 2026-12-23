import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/game/api";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { ProfileFollowControl } from "@/components/friends/ProfileFollowControl";
import { loadPlayerProfile } from "@/lib/follows/load";
import { isUuid } from "@/lib/follows/rules";

export const metadata = { title: "Player | shithead.eu", robots: { index: false } };

/**
 * A friend's profile (DEV-580). Yourself goes to /account; a player you follow, who follows you or
 * whom you have played with opens; anything else (and an unknown or removed account) is the same
 * 404. A failed load throws into the route's error screen.
 */
export default async function PlayerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/players/${id}`);
  if (user.id === id) redirect("/account");

  const result = await loadPlayerProfile(createServiceClient(), user.id, id);
  if (result.status === "notFound") notFound();
  if (result.status === "error") throw new Error("player profile failed to load");

  return (
    <FeltPage>
      <SiteNav />
      <ProfileFollowControl data={result.profile} />
    </FeltPage>
  );
}

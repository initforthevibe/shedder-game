import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { withNext } from "@/lib/auth/nextPath";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/game/api";
import { getLeagueDetail } from "@/lib/game/leagues";
import { detailExtras } from "@/lib/leagues/privacy";
import LeagueDetail from "@/components/leagues/LeagueDetail";
import { LeagueNotFoundView } from "@/components/leagues/LeagueDetailView";
import { LeaguesFrame } from "@/components/leagues/parts";

// League pages are never indexed: robots.ts disallows /leagues/ and the sitemap lists none; this keeps it
// true for a crawler that ignores robots.txt. The title carries no league name.
export const metadata: Metadata = { title: "League | shithead.eu", robots: { index: false, follow: false } };

export default async function LeagueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { id } = await params;

  // A shared league link keeps its destination: sign up (or in), then back here (DEV-589).
  if (!user) redirect(withNext("/join", `/leagues/${id}`));

  // Load detail directly via the shared loader — no HTTP self-fetch, so this
  // works identically in dev and production regardless of base-URL env vars.
  // The answer is shaped for this viewer (member, admin or outsider, spec 2026-11-20); an unknown or
  // malformed id is a 404 for everyone.
  const result = await getLeagueDetail(createServiceClient(), id, user.id);
  const data = result.status === 200 ? result.data : null;

  if (!data) {
    return (
      <LeaguesFrame width="narrow">
        <LeagueNotFoundView forbidden={false} />
      </LeaguesFrame>
    );
  }

  const extras = detailExtras(data, { isMember: data.isMember, isAdmin: data.isAdmin });

  return (
    <LeaguesFrame back={{ href: "/leagues", label: "Back to leagues" }}>
      <LeagueDetail
        league={data.league}
        members={data.members}
        isMember={extras.viewer !== "outsider"}
        isAdmin={extras.viewer === "admin"}
        currentUserId={user.id}
        viewer={extras.viewer}
        access={extras.access}
        memberCount={extras.memberCount}
        showOnProfile={extras.showOnProfile}
        railPublic={extras.railPublic}
        request={extras.request}
      />
    </LeaguesFrame>
  );
}

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/pageMetadata";
import { createClient } from "@/lib/supabase/server";
import LeaguesDashboard from "@/components/leagues/LeaguesDashboard";
import { LeaguesPitchView } from "@/components/leagues/LeagueDetailView";
import { LeaguesFrame } from "@/components/leagues/parts";

export const metadata: Metadata = pageMetadata("/leagues");

export default async function LeaguesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Signed-out: show the pitch
  if (!user) {
    return (
      <LeaguesFrame width="narrow">
        <LeaguesPitchView />
      </LeaguesFrame>
    );
  }

  // Signed-in: show the leagues dashboard
  return (
    <LeaguesFrame>
      <LeaguesDashboard />
    </LeaguesFrame>
  );
}

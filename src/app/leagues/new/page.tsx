import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CreateLeagueForm from "@/components/leagues/CreateLeagueForm";
import { LeaguesFrame, PageHeading } from "@/components/leagues/parts";

export const metadata: Metadata = { title: "New league | shithead.eu", robots: { index: false, follow: false } };

export default async function NewLeaguePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <LeaguesFrame width="narrow" back={{ href: "/leagues", label: "Back to leagues" }}>
      <PageHeading
        title="New league"
        lede="Set the rules, name your league, and let the games begin."
      />
      <CreateLeagueForm />
    </LeaguesFrame>
  );
}

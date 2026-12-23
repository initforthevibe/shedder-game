import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import PublicDirectory from "@/components/leagues/PublicDirectory";
import { LeaguesFrame } from "@/components/leagues/parts";

// Not indexed (robots.ts disallows /leagues/ and the sitemap lists none; this covers crawlers that ignore it).
export const metadata: Metadata = { title: "Public leagues | shithead.eu", robots: { index: false, follow: false } };

export default async function BrowseLeaguesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <LeaguesFrame back={{ href: "/leagues", label: "Back to leagues" }}>
      <PublicDirectory />
    </LeaguesFrame>
  );
}

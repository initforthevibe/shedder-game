import type { Metadata, Viewport } from "next";
import { createClient } from "@/lib/supabase/server";
import JourneyApp from "@/components/journey/JourneyApp";
import { JourneyGate } from "@/components/journey/JourneyGate";

export const metadata: Metadata = {
  title: "Story Mode: Grandma's Deck",
  description: "Find Grandma's stolen deck. Story Mode: eleven levels against the bots, six bosses, 15 stars. Needs a free account, so your progress is saved.",
  alternates: { canonical: "/journey" },
  // Signed-out visitors (and crawlers) see the sign-up screen, so keep this URL out of the index.
  robots: { index: false, follow: true },
};

export const viewport: Viewport = { themeColor: "#24104a" };

export default async function JourneyPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Story Mode needs an account (owner decision, 2026-11-19). Progress made on this device before
  // signing up still merges into the account on the first sign-in (`useJourneySync`).
  if (!user) return <JourneyGate />;
  return <JourneyApp account={user.id} />;
}

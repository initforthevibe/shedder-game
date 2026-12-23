import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LeaguesFrame } from "@/components/leagues/parts";
import { RulesetMarket } from "@/components/rulesets/RulesetMarket";

export const metadata: Metadata = {
  title: "Rulesets | shithead.eu",
  robots: { index: false },
};

export default async function RulesetsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/rulesets");

  return (
    <LeaguesFrame back={{ href: "/account", label: "Back to account" }}>
      <RulesetMarket />
    </LeaguesFrame>
  );
}

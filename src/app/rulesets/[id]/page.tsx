import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { LeaguesFrame } from "@/components/leagues/parts";
import { RulesetPageView } from "@/components/rulesets/RulesetPageView";
import { RulesetPageActions } from "@/components/rulesets/RulesetPageActions";
import { getPublicPublished } from "@/lib/game/publishedRulesets";
import { isModerator } from "@/lib/avatarUpload";

// The public page of one published ruleset (DEV-1282), reached from a shared link: no sign-in needed
// to read it. Not indexed and not in the registry (src/lib/seo/site.ts).
const load = cache((id: string) => getPublicPublished(createServiceClient(), id));

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const ruleset = await load(id);
  return { title: `${ruleset ? ruleset.name : "Ruleset not found"} | shithead.eu`, robots: { index: false } };
}

export default async function RulesetPage({ params }: Props) {
  const { id } = await params;
  const ruleset = await load(id);
  if (!ruleset) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <LeaguesFrame back={user ? { href: "/rulesets", label: "All rulesets" } : undefined} width="narrow">
      <RulesetPageView
        ruleset={ruleset}
        actions={
          <RulesetPageActions
            id={ruleset.id}
            name={ruleset.name}
            signedIn={user !== null}
            moderator={isModerator(user, process.env.AVATAR_MODERATOR_IDS)}
            featured={ruleset.featured}
          />
        }
      />
    </LeaguesFrame>
  );
}

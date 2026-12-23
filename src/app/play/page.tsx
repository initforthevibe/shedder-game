import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import CreateOrJoin from "@/components/play/CreateOrJoin";
import { AuthCard } from "@/components/auth/AuthCard";
import { LINK_CLASS } from "@/components/auth/fields";
import { FeltPage } from "@/components/ui/FeltPage";
import { PillButton } from "@/components/ui/PillButton";
import { SiteNav } from "@/components/home/SiteNav";
import { withNext } from "@/lib/auth/nextPath";
import { createServiceClient } from "@/lib/supabase/server";
import { getPublicPublished } from "@/lib/game/publishedRulesets";
import { isRulesetId } from "@/lib/game/savedRulesets";

const PITCH = [
  "Create a private room in seconds",
  "Share a 6-letter code with your crew",
  "Standard or your own special cards",
  "2–4 players per table",
];

export default async function PlayPage({ searchParams }: { searchParams: Promise<{ ruleset?: string | string[] }> }) {
  const params = await searchParams;
  // DEV-1282: a share link opens the setup on a published ruleset; anything bad is the normal setup.
  const rulesetId = typeof params.ruleset === "string" && isRulesetId(params.ruleset) ? params.ruleset : null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Signed-out: the pitch
  if (!user) {
    const next = rulesetId ? `/play?ruleset=${rulesetId}` : "/play";
    return (
      <AuthCard
        title="Play online"
        lede="Create a table, share a code, drag your friends in. The card game where nobody wants to lose, now on your phone."
      >
        <ul className="mb-6 space-y-2 font-ft-body text-[18px] font-bold">
          {PITCH.map((line) => (
            <li key={line} className="flex gap-3">
              <span aria-hidden="true" className="mt-[6px] size-4 flex-none rounded-full border-[3px] border-ft-ink bg-ft-gold" />
              {line}
            </li>
          ))}
        </ul>
        <PillButton href={withNext("/join", next)} size="lg" className="w-full">
          Create a player
        </PillButton>
        <PillButton href="/practice" variant="secondary" className="mt-4 w-full">
          Practice vs bots
        </PillButton>
        <p className="mt-2 text-center font-ft-body text-[15px] font-medium text-ft-ink/70">No sign-in needed.</p>
        <p className="mt-6 text-center font-ft-body text-[16px] font-medium">
          Already playing?{" "}
          <Link href={withNext("/login", next)} className={LINK_CLASS}>
            Sign in
          </Link>
          <span className="mt-1 block text-ft-ink/70">Magic link sign-in, no password required.</span>
        </p>
      </AuthCard>
    );
  }

  // Signed-in: the create/join dashboard
  const shared = rulesetId ? await getPublicPublished(createServiceClient(), rulesetId) : null;
  return (
    <FeltPage>
      <SiteNav />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-6">
        <h1 className="font-ft-display text-[44px] font-normal leading-none text-ft-gold sm:text-[56px]">
          Play online
        </h1>
        <p className="mb-6 mt-3 font-ft-body text-[18px] font-medium text-ft-text">
          Start a table or jump into someone else&apos;s.
        </p>
        <PillButton href="/practice" variant="secondary" className="mb-8">
          Practice vs bots
        </PillButton>
        <CreateOrJoin initialRuleset={shared ? { name: shared.name, ruleset: shared.ruleset } : undefined} />
      </main>
    </FeltPage>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { PillButton } from "@/components/ui/PillButton";
import { JoinLeagueLink } from "@/components/leagues/JoinLeagueLink";
import { withNext } from "@/lib/auth/nextPath";
import { INVITE_CODE_LENGTH, normaliseInviteCode } from "@/lib/leagues/view";
import { createClient } from "@/lib/supabase/server";

// The invite code is in this URL: never hand it on in a Referer header.
export const metadata: Metadata = { title: "Join a league", referrer: "no-referrer", robots: { index: false, follow: false } };

interface JoinLeaguePageProps {
  searchParams: Promise<{ code?: string }>;
}

/**
 * A shared invite-only league link (DEV-589): /leagues/join?code=<invite code>. Signed out, the visitor
 * goes through sign-up and comes back here (`next` keeps the code; the `ref` cookie keeps the referral).
 * Signed in, one key joins through the existing POST /api/leagues/join. Opening the page never joins
 * and never looks the league up, so it cannot be used to test codes; the code is only checked by shape.
 */
export default async function JoinLeaguePage({ searchParams }: JoinLeaguePageProps) {
  const { code: rawCode } = await searchParams;
  const code = normaliseInviteCode(typeof rawCode === "string" ? rawCode : "");
  const valid = code.length === INVITE_CODE_LENGTH;

  if (valid) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) redirect(withNext("/join", `/leagues/join?code=${code}`));
    return (
      <AuthCard title="Join a league" lede="You have been invited to a Shithead league.">
        <JoinLeagueLink code={code} />
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Broken link" lede="This league link is missing its code. Ask for a fresh one.">
      <PillButton href="/leagues" className="w-full">
        Your leagues
      </PillButton>
    </AuthCard>
  );
}

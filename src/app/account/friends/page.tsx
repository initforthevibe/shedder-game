import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { BackLink } from "@/components/leagues/parts";
import { FriendsScreen } from "@/components/friends/FriendsScreen";
import { parseTab } from "@/lib/follows/rules";

export const metadata = { title: "Friends | shithead.eu", robots: { index: false } };

/** Your Following and Followers (DEV-580). Own lists only: signed-in players, nobody else's. */
export default async function FriendsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/account/friends");

  const { tab } = await searchParams;

  return (
    <FeltPage>
      <SiteNav />
      <main className="mx-auto w-full max-w-[34rem] px-4 pb-16 pt-2">
        <BackLink href="/account">Your seat</BackLink>
        <div className="rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
          <h1 className="mb-5 font-ft-display text-[36px] font-normal leading-none">Friends</h1>
          <FriendsScreen initialTab={parseTab(tab) ?? "following"} />
        </div>
      </main>
    </FeltPage>
  );
}

import { redirect } from "next/navigation";
import { TrackSignupFinished } from "@/components/analytics/TrackSignupFinished";
import { AuthCard } from "@/components/auth/AuthCard";
import { AvatarStep } from "@/components/auth/AvatarStep";
import { LeagueStep } from "@/components/auth/LeagueStep";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { PillButton } from "@/components/ui/PillButton";
import { avatarUrl, isAvatarKey, randomAvatarKey } from "@/lib/avatars";
import { safeNextPath } from "@/lib/auth/nextPath";
import { welcomeErrorMessage } from "@/lib/auth/welcomeErrors";
import { createClient } from "@/lib/supabase/server";

interface WelcomePageProps {
  searchParams: Promise<{ step?: string; next?: string; error?: string | string[]; joined?: string }>;
}

/** How long after finishing the "You're in" screen may still be opened. */
const DONE_WINDOW_MS = 10 * 60 * 1000;

/** True when `onboardedAt` (epoch ms) is recent enough to still show the "You're in" screen. */
function finishedRecently(onboardedAt: number): boolean {
  return Date.now() - onboardedAt < DONE_WINDOW_MS;
}

export default async function WelcomePage({ searchParams }: WelcomePageProps) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  const step = params.step === "league" || params.step === "done" ? params.step : "you";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, avatar, onboarded_at")
    .eq("id", user.id)
    .maybeSingle();
  // A failed read (for example the column does not exist yet) must never trap the player.
  if (error || !profile) redirect(next);

  const onboardedAt = profile.onboarded_at ? new Date(profile.onboarded_at).getTime() : null;
  if (onboardedAt !== null) {
    const justFinished = step === "done" && finishedRecently(onboardedAt);
    if (!justFinished) redirect(next);
  }

  if (step === "done" && onboardedAt !== null) {
    const src = avatarUrl(profile.avatar ?? "");
    return (
      <AuthCard step={5} title="You're in" lede="Straight to a table.">
        <div className="mb-6 flex flex-col items-center gap-3">
          {src && <AvatarRing src={src} alt="" size={120} />}
          <p className="break-words text-center font-ft-display text-[24px] leading-tight">
            {profile.display_name}
          </p>
        </div>
        <PillButton href="/play" className="w-full">
          Find a table
        </PillButton>
      </AuthCard>
    );
  }

  if (step === "league") {
    return (
      <AuthCard step={4} title="Got a league?" lede="Leagues keep score across game nights.">
        <LeagueStep next={next} />
      </AuthCard>
    );
  }

  const stored = profile.avatar ?? "";
  const initialKey = isAvatarKey(stored) ? stored : randomAvatarKey();
  return (
    <AuthCard step={3} title="This is you" lede="Dealt at random. Keep it or change it.">
      {params.joined === "1" && <TrackSignupFinished />}
      <AvatarStep initialKey={initialKey} next={next} error={welcomeErrorMessage(params.error)} />
    </AuthCard>
  );
}

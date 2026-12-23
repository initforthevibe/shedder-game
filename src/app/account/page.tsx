import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadJourneyProgress } from "@/lib/journey/progressData";
import { unlockedCharacters } from "@/lib/journey/unlocks";
import { approvedUploadUrl, isAvatarKey } from "@/lib/avatars";
import { BUCKET_PENDING, isModerator, uploadPath } from "@/lib/avatarUpload";
import { createServiceClient } from "@/lib/game/api";
import { AvatarUploadSection } from "@/components/account/AvatarUploadSection";
import { FeltPage } from "@/components/ui/FeltPage";
import { SiteNav } from "@/components/home/SiteNav";
import { accountErrorMessage } from "@/lib/auth/accountErrors";
import { AccountView } from "@/components/account/AccountView";
import { updateProfile, signOut } from "./actions";
import { listSavedRulesets } from "@/lib/game/savedRulesets";
import { listMyPublished } from "@/lib/game/publishedRulesets";
import { loadAchievements, loadQualifiedInvitees } from "@/lib/achievements/load";
import { FriendsSection } from "@/components/friends/FriendsSection";
import { BlockedPlayersSection } from "@/components/moderation/BlockedPlayersSection";
import { loadFollowCounts } from "@/lib/follows/load";
import { PasskeyManager } from "@/components/account/PasskeyManager";
import { ProfileLeaguesSettings } from "@/components/leagues/ProfileLeaguesContainers";

interface AccountPageProps {
  searchParams: Promise<{ saved?: string; error?: string }>;
}

export default async function AccountPage({ searchParams }: AccountPageProps) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar, avatar_upload_status, avatar_upload_token")
    .eq("id", user.id)
    .single();

  // The owner sees their own picture in any state: signed (private bucket) while it waits for
  // review, public once approved. A rejected file is deleted, so there is nothing to show.
  const uploadStatus = profile?.avatar_upload_status ?? null;
  const uploadToken = profile?.avatar_upload_token ?? null;
  let uploadPreview: string | null = null;
  if (uploadToken && uploadStatus === "pending") {
    const { data: signed } = await createServiceClient()
      .storage.from(BUCKET_PENDING)
      .createSignedUrl(uploadPath(user.id, uploadToken), 3600);
    uploadPreview = signed?.signedUrl ?? null;
  } else if (uploadToken && uploadStatus === "approved") {
    uploadPreview = approvedUploadUrl(user.id, uploadToken);
  }

  // Own rows only (RLS). Null on an error (for instance before migration 0011): the section hides.
  const savedRulesets = await listSavedRulesets(supabase, user.id);
  // Null on an error (for instance before migration 0019): the publish keys hide.
  const publishedRulesets = await listMyPublished(supabase, user.id);

  // Own results only, read with the service client after the auth check above. Null on an error: the section hides.
  const achievements = await loadAchievements(createServiceClient(), user.id);
  // Own follower counts (DEV-580). Null before migration 0025 or on an error: the tiles show a dash.
  const followCounts = await loadFollowCounts(createServiceClient(), user.id);
  // People who joined through this player's invites (the same count as "Invite 2 friends"); 0 shows nothing odd.
  const invited = (await loadQualifiedInvitees(createServiceClient(), user.id)).count;

  // DEV-595: the characters this account owns (journey progress and monthly titles). A failed read
  // owns only the starters; the server re-checks every locked pick anyway.
  const journey = (await loadJourneyProgress(createServiceClient(), user.id)) ?? {};
  const owned = unlockedCharacters({ journey, monthAwards: achievements?.awards ?? [] });

  const displayName = profile?.display_name ?? user.email?.split("@")[0] ?? "Player";
  const storedAvatar = profile?.avatar ?? "";
  // A legacy symbol (pre-migration) is not a key: show it as text, select nothing.
  const selectedKey = isAvatarKey(storedAvatar) ? storedAvatar : null;

  const params = await searchParams;
  const saved = params.saved === "password" ? "Password saved." : params.saved ? "Profile saved." : null;
  const error = accountErrorMessage(params.error);

  return (
    <FeltPage>
      <SiteNav />
      <AccountView
        displayName={displayName}
        email={user.email ?? ""}
        storedAvatar={storedAvatar}
        selectedKey={selectedKey}
        saved={saved}
        error={error}
        updateAction={updateProfile}
        signOutAction={signOut}
        savedRulesets={savedRulesets}
        publishedRulesets={publishedRulesets}
        achievements={achievements}
        owned={owned}
        friends={<FriendsSection counts={followCounts} />}
        blocked={<BlockedPlayersSection />}
        leaguesOnProfile={<ProfileLeaguesSettings />}
        invitedCount={invited}
        signInExtras={<PasskeyManager />}
        ownPicture={
          <AvatarUploadSection
            initialStatus={uploadStatus}
            initialPreviewUrl={uploadPreview}
            moderationHref={isModerator(user, process.env.AVATAR_MODERATOR_IDS) ? "/account/moderation" : undefined}
          />
        }
      />
    </FeltPage>
  );
}

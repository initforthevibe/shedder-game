import Link from "next/link";
import { CONTACT_EMAIL } from "../../../content/legal";
import { avatarUrl, type AvatarKey } from "@/lib/avatars";
import { CharacterPicker } from "@/components/account/CharacterPicker";
import { AvatarRing } from "@/components/ui/AvatarRing";
import { SoundSettings } from "@/components/account/SoundSettings";
import { TipsSettings } from "@/components/account/TipsSettings";
import { TableSkinSettings } from "@/components/account/TableSkinSettings";
import { RailChatSettings } from "@/components/account/RailChatSettings";
import { DeleteAccountSection } from "@/components/account/DeleteAccountSection";
import { SavedRulesetsManager, type MyPublished } from "@/components/account/SavedRulesetsManager";
import { AchievementsSection } from "@/components/account/AchievementsSection";
import type { AchievementsData } from "@/lib/achievements/evaluate";
import type { SavedRuleset } from "@/lib/game/customRuleset";
import { PillButton } from "@/components/ui/PillButton";
import { ERROR_CLASS, INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";

const SAVED_CLASS =
  "mb-5 rounded-[14px] border-[3px] border-ft-ink bg-ft-gold px-4 py-3 font-ft-body text-[16px] font-bold text-ft-ink";

/** Felt-table body of the signed-in account page. The page supplies data and the two form actions. */
export function AccountView({
  displayName,
  email,
  storedAvatar,
  selectedKey,
  saved,
  error,
  updateAction,
  signOutAction,
  savedRulesets,
  publishedRulesets,
  achievements,
  signInExtras,
  ownPicture,
  friends,
  blocked,
  leaguesOnProfile,
  invitedCount = null,
  owned,
}: {
  displayName: string;
  email: string;
  /** Raw stored value: a key, a legacy symbol or empty. */
  storedAvatar: string;
  /** The stored value when it is one of the twelve keys, else null (nothing preselected). */
  selectedKey: AvatarKey | null;
  /** The confirmation to show after a save ("Profile saved."), or null. */
  saved: string | null;
  error: string | null;
  updateAction: (formData: FormData) => void | Promise<void>;
  signOutAction: () => void | Promise<void>;
  /** The player's saved rulesets; null when they could not be loaded (the section is left out). */
  savedRulesets: SavedRuleset[] | null;
  /** My published rulesets (marketplace); null hides the publish keys. */
  publishedRulesets?: MyPublished[] | null;
  /** Achievements, level and streaks; null when they could not be loaded (the section is left out). */
  achievements?: AchievementsData | null;
  /** More sign-in options under the password key (the passkeys, when switched on). */
  signInExtras?: React.ReactNode;
  /** The "Your own picture" section (upload, status), under the character picker. */
  ownPicture?: React.ReactNode;
  /** The Friends section (followers and following, DEV-580), between the picture and the achievements. */
  friends?: React.ReactNode;
  /** The Blocked players section (DEV-592), after Friends. */
  blocked?: React.ReactNode;
  /** The "Leagues on your profile" switches (league privacy tiers); the section hides itself when there is nothing to choose. */
  leaguesOnProfile?: React.ReactNode;
  /** How many people joined through this player's invite links (DEV-589); null leaves the line out. */
  invitedCount?: number | null;
  /**
   * The characters this account may wear (DEV-595: starters, monthly titles, journey rewards). A
   * locked one that is not in here is greyed with how to unlock it. Left out, only the starters are open.
   */
  owned?: ReadonlySet<string>;
}) {
  const previewUrl = avatarUrl(storedAvatar);

  return (
    <main className="flex flex-col items-center px-4 pb-16 pt-4">
      <div className="w-full max-w-[34rem] rounded-[24px] border-[3px] border-ft-ink bg-ft-cream p-6 text-ft-ink shadow-[5px_6px_0_#0d0624] sm:p-8">
        <h1 className="font-ft-display text-[36px] font-normal leading-none sm:text-[42px]">
          Your seat
        </h1>

        <div className="mb-6 mt-5 flex items-center gap-4">
          {previewUrl ? (
            <AvatarRing src={previewUrl} alt="" size={72} />
          ) : (
            <span
              aria-hidden="true"
              className="grid h-[72px] w-[72px] flex-none place-items-center rounded-full border-[3px] border-ft-ink bg-ft-gold text-[32px] shadow-[3px_3px_0_#1a1340]"
            >
              {storedAvatar || "♠"}
            </span>
          )}
          <div className="min-w-0">
            <p className="break-words font-ft-display text-[24px] leading-tight">{displayName}</p>
            <p className="break-all font-ft-body text-[16px] font-medium text-ft-ink/70">{email}</p>
          </div>
        </div>

        {saved && (
          <div role="status" className={SAVED_CLASS}>
            {saved}
          </div>
        )}
        {error && (
          <div role="alert" className={ERROR_CLASS}>
            {error}
          </div>
        )}

        <form action={updateAction}>
          <div className="mb-6">
            <label htmlFor="display_name" className={LABEL_CLASS}>
              Display name <span className="font-medium text-ft-ink/60">(1-24 characters)</span>
            </label>
            <input
              id="display_name"
              name="display_name"
              type="text"
              defaultValue={displayName}
              maxLength={24}
              minLength={1}
              required
              className={INPUT_CLASS}
            />
          </div>

          <CharacterPicker selectedKey={selectedKey} owned={owned} />

          <PillButton type="submit" className="w-full">
            Save
          </PillButton>
        </form>

        {ownPicture}
        {friends}
        {leaguesOnProfile}
        {blocked}
        {invitedCount !== null && (
          <p className="mt-6 border-t-[3px] border-ft-ink/15 pt-6 font-ft-body text-[16px] font-bold">
            {invitedCount === 1
              ? "1 friend has joined through your invites."
              : `${invitedCount} friends have joined through your invites.`}
          </p>
        )}
        {achievements && <AchievementsSection data={achievements} />}

        <section aria-labelledby="sign-in-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
          <h2 id="sign-in-title" className="font-ft-display text-[26px] font-normal leading-none">
            Signing in
          </h2>
          <p className="mt-3 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/75">
            Sign in with an email link, or set a password so you never have to wait for one.
          </p>
          <PillButton href="/account/password" variant="secondary" size="sm" className="mt-4">
            Set or change password
          </PillButton>
          {signInExtras}
        </section>

        {savedRulesets && <SavedRulesetsManager initial={savedRulesets} initialPublished={publishedRulesets} />}

        <SoundSettings />

        <TableSkinSettings />

        <TipsSettings />
        <RailChatSettings />

        <form action={signOutAction} className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
          <PillButton type="submit" variant="secondary" className="w-full">
            Sign out
          </PillButton>
        </form>

        <DeleteAccountSection />
      </div>
      <nav aria-label="Legal and contact" className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[15px] font-semibold">
        <Link href="/privacy" className="text-ft-text no-underline hover:text-ft-gold hover:underline">
          Privacy
        </Link>
        <Link href="/terms" className="text-ft-text no-underline hover:text-ft-gold hover:underline">
          Terms
        </Link>
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-ft-text no-underline hover:text-ft-gold hover:underline">
          {CONTACT_EMAIL}
        </a>
      </nav>
    </main>
  );
}

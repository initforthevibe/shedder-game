import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import type { ConfirmCopy, LeagueVisibility } from "@/lib/leagues/privacy";
import { ConfirmSheet } from "./ConfirmSheet";
import { LevelChoice } from "./LevelChoice";
import { CARD_CLASS, ErrorBox } from "./parts";

export interface LeagueSettingsViewProps {
  /** The saved level. */
  current: LeagueVisibility;
  /** Public, but the admin has not yet said outsiders may watch (`rail_public_at` is empty). */
  railPending: boolean;
  busy: boolean;
  /** A fixed error line (never server text). */
  error: string | null;
  /** "Saved." style line after a change. */
  notice: string | null;
  /** The level the admin picked that needs a confirmation, or null. */
  pendingLevel: LeagueVisibility | null;
  /** Show the one-time "let outsiders watch" confirmation. */
  railOpen: boolean;
  /** The words of the open confirmation sheet, or null when none is open. */
  sheet: ConfirmCopy | null;
  onSelect: (level: LeagueVisibility) => void;
  onConfirm: () => void;
  onCancel: () => void;
  onRailAsk: () => void;
  /** Draw the sheet in the page flow (the style guide). */
  sheetInline?: boolean;
}

/**
 * The admin's "Who can join" card on the league page: the three levels with their help, the one-time
 * "let anyone watch?" prompt for an existing public league, and the confirmation sheets (going Public,
 * leaving Public, letting outsiders watch). Presentational; `LeagueSettings` owns the requests.
 */
export function LeagueSettingsView({
  current,
  railPending,
  busy,
  error,
  notice,
  sheet,
  pendingLevel,
  railOpen,
  onSelect,
  onConfirm,
  onCancel,
  onRailAsk,
  sheetInline = false,
}: LeagueSettingsViewProps) {
  const uid = useId();
  return (
    <section aria-labelledby={`${uid}-settings`} className={`${CARD_CLASS} sm:p-8`}>
      <h2 id={`${uid}-settings`} className="font-ft-display text-[28px] font-normal leading-none">
        Who can join
      </h2>
      <p className="mt-2 font-ft-body text-[16px] font-medium leading-snug text-ft-ink/80">
        You choose how open this league is. Members can leave whenever they like.
      </p>

      {railPending && !railOpen && (
        <div className="mt-5 rounded-[18px] border-[3px] border-ft-ink bg-ft-gold p-4">
          <p className="font-ft-display text-[22px] leading-tight">Let anyone watch your live games and chat?</p>
          <p className="mt-1 font-ft-body text-[15px] font-medium leading-snug">
            Your league is Public, so players with an account can see your standings and join. Watching live games, chat and
            emotes stays off until you say yes.
          </p>
          <PillButton variant="secondary" onClick={onRailAsk} disabled={busy} className="mt-3 min-h-[44px] w-full sm:w-auto">
            Review and decide
          </PillButton>
        </div>
      )}

      <div className="mt-5">
        <LevelChoice name={`${uid}-level`} checked={current} onSelect={onSelect} disabled={busy} />
      </div>

      {current === "request" && (
        <p className="mt-3 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">
          Switching to Invite only closes the requests that are waiting.
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-[14px] border-[3px] border-ft-ink bg-ft-teal px-4 py-3 font-ft-body text-[16px] font-bold">
          {notice}
        </p>
      )}
      {error && !sheet && (
        <div className="mt-4">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}

      {sheet && (
        <ConfirmSheet
          key={railOpen ? "rail" : (pendingLevel ?? "none")}
          copy={sheet}
          inline={sheetInline}
          busy={busy}
          error={error}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      )}
    </section>
  );
}

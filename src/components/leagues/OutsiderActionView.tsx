import { PillButton } from "@/components/ui/PillButton";
import { askAgainLabel, type OutsiderKey } from "@/lib/leagues/privacy";
import { ErrorBox } from "./parts";

export interface OutsiderActionViewProps {
  action: OutsiderKey;
  /** A request, a withdrawal or a join is in flight. */
  busy: boolean;
  /** A fixed error line, or null. */
  error: string | null;
  now: Date;
  onJoin: () => void;
  onRequest: () => void;
  onWithdraw: () => void;
}

const PROFILE_LINE =
  "Joining shows this league on your profile. You can hide it any time.";
const NOTE_CLASS = "mt-3 font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70";

/**
 * The one key a non-member gets, by level (spec section 3): Invite only has none, only a quiet note;
 * By request has Request to join, Requested (with Withdraw) and Declined until the cooldown ends;
 * Public has Join. One colour per function: asking and joining are the same function, so both are gold.
 */
export function OutsiderActionView({ action, busy, error, now, onJoin, onRequest, onWithdraw }: OutsiderActionViewProps) {
  return (
    <div>
      {error && (
        <div className="mb-3">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}

      {action.kind === "note" && (
        <p className="rounded-[14px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 text-center font-ft-body text-[16px] font-bold">
          {action.text}. Ask a member to invite you.
        </p>
      )}

      {action.kind === "join" && (
        <>
          <PillButton size="lg" onClick={onJoin} disabled={busy} aria-busy={busy} className="w-full">
            {busy ? "Joining..." : "Join this league"}
          </PillButton>
          <p className={NOTE_CLASS}>{PROFILE_LINE}</p>
        </>
      )}

      {action.kind === "request" && (
        <>
          <PillButton size="lg" onClick={onRequest} disabled={busy} aria-busy={busy} className="w-full">
            {busy ? "Sending..." : "Request to join"}
          </PillButton>
          <p className={NOTE_CLASS}>
            The league admin decides. You will see the answer on your Leagues page. {PROFILE_LINE}
          </p>
        </>
      )}

      {action.kind === "requested" && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <p
            role="status"
            className="min-h-[44px] flex-1 rounded-[14px] border-[3px] border-ft-ink bg-ft-teal px-4 py-2.5 text-center font-ft-body text-[17px] font-bold"
          >
            Requested. The admin has not answered yet.
          </p>
          <PillButton variant="secondary" onClick={onWithdraw} disabled={busy} aria-busy={busy} className="min-h-[44px] w-full sm:w-auto">
            {busy ? "Withdrawing..." : "Withdraw"}
          </PillButton>
        </div>
      )}

      {action.kind === "declined" && (
        <>
          <PillButton size="lg" disabled className="w-full">
            Declined
          </PillButton>
          <p className={NOTE_CLASS}>Your request was declined. {askAgainLabel(action.until, now)}.</p>
        </>
      )}
    </div>
  );
}

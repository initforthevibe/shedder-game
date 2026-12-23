import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { invitedWhen, type InvitationRow } from "@/lib/leagues/invites";
import { Chip, ErrorBox, SectionHeading, VisibilityChip, CARD_CLASS } from "./parts";

export interface InvitationsViewProps {
  invitations: InvitationRow[];
  loadError: string | null;
  /** The invitation being answered right now (its keys are disabled). */
  busyId: string | null;
  /** A fixed error line per invitation. */
  errors: Record<string, string>;
  now: Date;
  /** A line above the list, e.g. when "Decline all" failed. */
  listError?: string | null;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
  /** Decline every pending invitation; the key shows from 2 pending invitations up. */
  onDeclineAll: () => void;
}

/** "Invitations" at the top of /leagues. Renders nothing when there is nothing to show. */
export function InvitationsView({
  invitations,
  loadError,
  busyId,
  errors,
  now,
  listError = null,
  onAccept,
  onDecline,
  onDeclineAll,
}: InvitationsViewProps) {
  const uid = useId();
  if (invitations.length === 0 && !loadError) return null;
  return (
    <section aria-labelledby={`${uid}-invitations-heading`} className="mb-12">
      <div className="mb-5 flex items-center gap-3">
        <SectionHeading id={`${uid}-invitations-heading`}>Invitations</SectionHeading>
        {invitations.length > 0 && <Chip tone="gold">{invitations.length}</Chip>}
        {invitations.length >= 2 && (
          <PillButton
            variant="secondary"
            onClick={onDeclineAll}
            disabled={busyId !== null}
            className="ml-auto min-h-[44px]"
          >
            Decline all
          </PillButton>
        )}
      </div>
      {loadError && <ErrorBox>{loadError}</ErrorBox>}
      {listError && <ErrorBox>{listError}</ErrorBox>}
      {invitations.length > 0 && (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
          {invitations.map((inv) => {
            const busy = busyId === inv.id;
            return (
              <li key={inv.id} className={`${CARD_CLASS} flex flex-col gap-4`}>
                <div className="min-w-0">
                  <p className="break-words font-ft-display text-[26px] leading-tight">{inv.leagueName}</p>
                  <p className="mt-1 font-ft-body text-[16px] font-medium text-ft-ink/80">
                    {inv.inviterName} invited you
                    <span className="text-ft-ink/60"> · {invitedWhen(inv.createdAt, now)}</span>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <VisibilityChip visibility={inv.visibility} />
                  </div>
                </div>
                {errors[inv.id] && <ErrorBox>{errors[inv.id]}</ErrorBox>}
                <div className="mt-auto flex gap-3">
                  <PillButton
                    variant="go"
                    onClick={() => onAccept(inv.id)}
                    disabled={busyId !== null}
                    aria-busy={busy}
                    className="min-h-[44px] flex-1"
                  >
                    Accept
                  </PillButton>
                  <PillButton
                    variant="secondary"
                    onClick={() => onDecline(inv.id)}
                    disabled={busyId !== null}
                    className="min-h-[44px] flex-1"
                  >
                    Decline
                  </PillButton>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

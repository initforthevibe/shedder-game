import { useId } from "react";
import Link from "next/link";
import { PillButton } from "@/components/ui/PillButton";
import { invitedWhen } from "@/lib/leagues/invites";
import { askAgainLabel, cooldownEnd, type MyJoinRequest } from "@/lib/leagues/privacy";
import { CARD_CLASS, Chip, ErrorBox, FELT_FOCUS, SectionHeading } from "./parts";

export interface YourRequestsViewProps {
  requests: MyJoinRequest[];
  loadError: string | null;
  /** The request being withdrawn right now. */
  busyId: string | null;
  errors: Record<string, string>;
  now: Date;
  onWithdraw: (id: string) => void;
}

/**
 * "Your requests" on /leagues, under Invitations: the join requests you sent and how they stand. A
 * waiting one can be withdrawn; a declined one says when you may ask again. Nobody is notified of an
 * answer, so this is where the result shows. Renders nothing when there is nothing to show.
 */
export function YourRequestsView({ requests, loadError, busyId, errors, now, onWithdraw }: YourRequestsViewProps) {
  const uid = useId();
  if (requests.length === 0 && !loadError) return null;
  return (
    <section aria-labelledby={`${uid}-your-requests`} className="mb-12">
      <div className="mb-5 flex items-center gap-3">
        <SectionHeading id={`${uid}-your-requests`}>Your requests</SectionHeading>
        {requests.length > 0 && <Chip tone="gold">{requests.length}</Chip>}
      </div>
      {loadError && <ErrorBox>{loadError}</ErrorBox>}
      {requests.length > 0 && (
        <ul className="grid list-none gap-4 p-0 sm:grid-cols-2">
          {requests.map((req) => {
            const pending = req.status === "pending";
            const until = cooldownEnd(req);
            return (
              <li key={req.id} className={`${CARD_CLASS} flex flex-col gap-3`}>
                <div className="min-w-0">
                  <Link
                    href={`/leagues/${req.leagueId}`}
                    className={`break-words font-ft-display text-[26px] leading-tight text-ft-ink underline-offset-4 hover:underline ${FELT_FOCUS}`}
                  >
                    {req.leagueName}
                  </Link>
                  <p className="mt-1 font-ft-body text-[16px] font-medium text-ft-ink/80">
                    {pending ? "Waiting for the admin" : "Declined"}
                    <span className="text-ft-ink/60">
                      {" "}
                      · {pending ? "asked" : "answered"} {invitedWhen(pending ? req.createdAt : (req.decidedAt ?? req.createdAt), now).toLowerCase()}
                    </span>
                  </p>
                  {!pending && until !== null && (
                    <p className="mt-1 font-ft-body text-[14px] font-bold text-ft-ink/70">
                      {askAgainLabel(new Date(until).toISOString(), now)}.
                    </p>
                  )}
                </div>
                {errors[req.id] && <ErrorBox>{errors[req.id]}</ErrorBox>}
                {pending && (
                  <PillButton
                    variant="secondary"
                    onClick={() => onWithdraw(req.id)}
                    disabled={busyId !== null}
                    aria-busy={busyId === req.id}
                    aria-label={`Withdraw your request to join ${req.leagueName}`}
                    className="mt-auto min-h-[44px] w-full"
                  >
                    Withdraw
                  </PillButton>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

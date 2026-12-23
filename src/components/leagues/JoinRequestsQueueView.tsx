import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import { invitedWhen } from "@/lib/leagues/invites";
import { playerNameOrRemoved } from "@/lib/game/removedPlayer";
import { memberSinceLabel } from "@/lib/game/playerCardClient";
import type { JoinRequestRow } from "@/lib/leagues/privacy";
import { CARD_CLASS, Chip, ErrorBox, PlayerAvatar, SectionHeading, SkeletonBlocks } from "./parts";

export interface JoinRequestsQueueViewProps {
  /** null while loading */
  requests: JoinRequestRow[] | null;
  loadError: string | null;
  /** The request being answered right now (all keys are disabled). */
  busyId: string | null;
  /** A fixed error line per request. */
  errors: Record<string, string>;
  now: Date;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}

/**
 * The admin's queue of join requests (By request level): who asked, with name, picture, member since,
 * games played and when. Accept (teal, the join) and Decline (cream); there is no free text, nothing to
 * write and nobody is notified. Empty state when nobody is waiting.
 */
export function JoinRequestsQueueView({ requests, loadError, busyId, errors, now, onAccept, onDecline }: JoinRequestsQueueViewProps) {
  const uid = useId();
  return (
    <section aria-labelledby={`${uid}-requests`}>
      <div className="mb-5 flex items-center gap-3">
        <SectionHeading id={`${uid}-requests`}>Join requests</SectionHeading>
        {requests !== null && requests.length > 0 && <Chip tone="gold">{requests.length}</Chip>}
      </div>

      {loadError && <ErrorBox>{loadError}</ErrorBox>}
      {requests === null && !loadError && (
        <SkeletonBlocks count={2} className="h-[120px]" wrapperClassName="grid gap-3 sm:grid-cols-2" />
      )}

      {requests !== null && requests.length === 0 && (
        <p className={`${CARD_CLASS} text-center font-ft-body text-[17px] font-bold`}>
          No requests waiting. People who ask to join show up here.
        </p>
      )}

      {requests !== null && requests.length > 0 && (
        <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
          {requests.map((req) => {
            const busy = busyId === req.id;
            return (
              <li key={req.id} className={`${CARD_CLASS} flex flex-col gap-4`}>
                <div className="flex items-center gap-3">
                  <PlayerAvatar value={req.player.avatar} size={48} />
                  <div className="min-w-0">
                    <p className="break-words font-ft-display text-[24px] leading-tight">{playerNameOrRemoved(req.player.name)}</p>
                    <p className="font-ft-body text-[14px] font-bold text-ft-ink/70">
                      Member since {memberSinceLabel(req.player.memberSince) || "unknown"} · {req.player.gamesPlayed} {req.player.gamesPlayed === 1 ? "game" : "games"}
                    </p>
                    <p className="font-ft-body text-[14px] font-medium text-ft-ink/60">Asked {invitedWhen(req.createdAt, now).toLowerCase()}</p>
                  </div>
                </div>
                {errors[req.id] && <ErrorBox>{errors[req.id]}</ErrorBox>}
                <div className="mt-auto flex gap-3">
                  <PillButton
                    variant="go"
                    onClick={() => onAccept(req.id)}
                    disabled={busyId !== null}
                    aria-busy={busy}
                    aria-label={`Accept ${playerNameOrRemoved(req.player.name)}`}
                    className="min-h-[44px] flex-1"
                  >
                    Accept
                  </PillButton>
                  <PillButton
                    variant="secondary"
                    onClick={() => onDecline(req.id)}
                    disabled={busyId !== null}
                    aria-label={`Decline ${playerNameOrRemoved(req.player.name)}`}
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

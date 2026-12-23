import { useId } from "react";
import { PillButton } from "@/components/ui/PillButton";
import type { InvitableRow } from "@/lib/leagues/invites";
import { CARD_CLASS, Chip, ErrorBox, PlayerAvatar, SectionHeading, SkeletonBlocks } from "./parts";

export type InvitePanelState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; friends: InvitableRow[]; memberCount: number; maxMembers: number };

export interface InviteFriendsPanelViewProps {
  state: InvitePanelState;
  /** The friend whose request is running (all keys wait). */
  busyId: string | null;
  /** A fixed error line for the last failed action. */
  error: string | null;
  onInvite: (friend: InvitableRow) => void;
  onWithdraw: (friend: InvitableRow) => void;
  onRetry: () => void;
  /** The "Find a player" block (live or a styleguide sample), shown under the friends in every state. */
  find?: React.ReactNode;
}

/** "Invite friends" on a league page, for members. */
export function InviteFriendsPanelView({
  state,
  busyId,
  error,
  onInvite,
  onWithdraw,
  onRetry,
  find,
}: InviteFriendsPanelViewProps) {
  const uid = useId();
  const full = state.status === "ok" && state.memberCount >= state.maxMembers;
  return (
    <section aria-labelledby={`${uid}-invite-heading`}>
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <SectionHeading id={`${uid}-invite-heading`}>Invite friends</SectionHeading>
        {state.status === "ok" && (
          <Chip tone={full ? "gold" : "face"}>
            {state.memberCount} / {state.maxMembers} members
          </Chip>
        )}
      </div>

      {state.status === "loading" && (
        <SkeletonBlocks count={2} className="h-[72px]" wrapperClassName="grid gap-3" />
      )}

      {state.status === "error" && (
        <div className="space-y-3">
          <ErrorBox>{state.message}</ErrorBox>
          <PillButton variant="secondary" onClick={onRetry} className="min-h-[44px]">
            Try again
          </PillButton>
        </div>
      )}

      {state.status === "ok" && (
        <>
          {error && (
            <div className="mb-3">
              <ErrorBox>{error}</ErrorBox>
            </div>
          )}
          {full && (
            <p className="mb-3 font-ft-body text-[16px] font-bold text-ft-text">
              This league is full. It holds at most {state.maxMembers} players.
            </p>
          )}
          {state.friends.length === 0 ? (
            <div className={`${CARD_CLASS} text-center`}>
              <p className="mx-auto max-w-[36ch] font-ft-body text-[17px] font-medium leading-snug text-ft-ink/80">
                Players you follow or play with show up here. Or find a player below.
              </p>
            </div>
          ) : (
            <ul className="grid list-none gap-3 p-0 sm:grid-cols-2">
              {state.friends.map((friend) => {
                const invited = friend.inviteId !== null;
                return (
                  <li
                    key={friend.id}
                    className="flex min-h-[64px] items-center gap-3 rounded-[18px] border-[3px] border-ft-ink bg-ft-cream px-4 py-3 text-ft-ink shadow-[3px_4px_0_#0d0624]"
                  >
                    <PlayerAvatar value={friend.avatar} size={40} />
                    <span className="min-w-0 flex-1 truncate font-ft-body text-[18px] font-bold">{friend.name}</span>
                    {invited ? (
                      <span className="flex flex-none items-center gap-2">
                        <Chip tone="teal">Invited</Chip>
                        <PillButton
                          variant="secondary"
                          size="sm"
                          onClick={() => onWithdraw(friend)}
                          disabled={busyId !== null}
                          aria-label={`Withdraw the invitation to ${friend.name}`}
                          className="min-h-[44px]"
                        >
                          Withdraw
                        </PillButton>
                      </span>
                    ) : (
                      <PillButton
                        size="sm"
                        onClick={() => onInvite(friend)}
                        disabled={busyId !== null || full}
                        aria-label={`Invite ${friend.name}`}
                        className="min-h-[44px] flex-none"
                      >
                        Invite
                      </PillButton>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {find && <div className="mt-8">{find}</div>}
    </section>
  );
}

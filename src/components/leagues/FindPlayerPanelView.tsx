import { useId } from "react";
import { INPUT_CLASS, LABEL_CLASS } from "@/components/auth/fields";
import { PillButton } from "@/components/ui/PillButton";
import type { FoundPlayer } from "@/lib/leagues/findPlayer";
import { CARD_CLASS, Chip, ErrorBox, PlayerAvatar } from "./parts";

export type FindTab = "name" | "email";
const TABS: readonly FindTab[] = ["name", "email"];
const TAB_LABEL: Record<FindTab, string> = { name: "Name", email: "Email" };

export type NameSearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ok"; players: FoundPlayer[] };

export type EmailState =
  | { status: "idle" }
  | { status: "sending" }
  | { status: "sent" }
  | { status: "error"; message: string };

/** How someone without an account joins: the league link (public), the code (invite-only, admin), or ask the admin. */
export type ShareInfo = { kind: "link" } | { kind: "code"; code: string } | { kind: "ask" };

export interface FindPlayerPanelViewProps {
  tab: FindTab;
  onTab: (tab: FindTab) => void;
  name: string;
  onNameChange: (value: string) => void;
  onSearch: () => void;
  search: NameSearchState;
  /** Ids invited from this panel (their key reads "Invited"). */
  invitedIds: ReadonlySet<string>;
  /** The player whose invite request is running. */
  busyId: string | null;
  /** A fixed error line for the last failed invite. */
  inviteError: string | null;
  email: string;
  onEmailChange: (value: string) => void;
  onSendEmail: () => void;
  emailState: EmailState;
  share: ShareInfo;
  copied: boolean;
  onCopy: () => void;
  onInvite: (player: FoundPlayer) => void;
}

/** "Find a player" in the invite panel: a real tablist, Name | Email (DEV-586). */
export function FindPlayerPanelView({
  tab,
  onTab,
  name,
  onNameChange,
  onSearch,
  search,
  invitedIds,
  busyId,
  inviteError,
  email,
  onEmailChange,
  onSendEmail,
  emailState,
  share,
  copied,
  onCopy,
  onInvite,
}: FindPlayerPanelViewProps) {
  const uid = useId();
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    onTab(TABS[next]);
    document.getElementById(`${uid}-tab-${TABS[next]}`)?.focus();
  };
  const searching = search.status === "loading";
  const sending = emailState.status === "sending";

  return (
    <div className={`${CARD_CLASS}`}>
      <h3 className="font-ft-display text-[24px] font-normal leading-none">Find a player</h3>
      <div role="tablist" aria-label="Find a player by" className="mt-4 grid grid-cols-2 gap-2">
        {TABS.map((t, i) => {
          const selected = t === tab;
          return (
            <button
              key={t}
              id={`${uid}-tab-${t}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${uid}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onTab(t)}
              onKeyDown={(e) => onKey(e, i)}
              className={`min-h-11 cursor-pointer rounded-full border-[3px] border-ft-ink px-3 font-ft-display text-[16px] uppercase tracking-wide text-ft-ink ${
                selected ? "bg-ft-gold shadow-[3px_3px_0_#1a1340]" : "bg-transparent text-ft-ink/65 hover:bg-white/40"
              }`}
            >
              {TAB_LABEL[t]}
            </button>
          );
        })}
      </div>

      <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`} className="mt-4">
        {tab === "name" ? (
          <div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSearch();
              }}
            >
              <label htmlFor={`${uid}-name`} className={LABEL_CLASS}>
                Player name
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id={`${uid}-name`}
                  type="text"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  maxLength={40}
                  autoComplete="off"
                  spellCheck={false}
                  aria-describedby={`${uid}-name-hint`}
                  className={`${INPUT_CLASS} min-w-0 flex-1`}
                />
                <PillButton
                  type="submit"
                  disabled={searching || name.trim().length < 2}
                  aria-busy={searching}
                  className="min-h-[44px] w-full sm:w-auto"
                >
                  {searching ? "Searching..." : "Search"}
                </PillButton>
              </div>
              <p id={`${uid}-name-hint`} className="mt-2 font-ft-body text-[14px] font-medium text-ft-ink/60">
                Type the exact name, as the player spells it.
              </p>
            </form>

            <div className="mt-4" aria-live="polite">
              {search.status === "error" && <ErrorBox>{search.message}</ErrorBox>}
              {inviteError && (
                <div className="mt-3">
                  <ErrorBox>{inviteError}</ErrorBox>
                </div>
              )}
              {search.status === "ok" && search.players.length === 0 && (
                <p className="font-ft-body text-[16px] font-bold text-ft-ink/80">No player with that name.</p>
              )}
              {search.status === "ok" && search.players.length > 0 && (
                <ul className="m-0 mt-3 grid list-none gap-3 p-0">
                  {search.players.map((p) => {
                    const invited = invitedIds.has(p.id);
                    return (
                      <li
                        key={p.id}
                        className="flex min-h-[64px] items-center gap-3 rounded-[18px] border-[3px] border-ft-ink bg-ft-face px-4 py-3 text-ft-ink shadow-[3px_4px_0_#0d0624]"
                      >
                        <PlayerAvatar value={p.avatar} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-ft-body text-[18px] font-bold">{p.name}</span>
                          {p.memberSince && (
                            <span className="block font-ft-body text-[14px] font-medium text-ft-ink/70">
                              Member since {p.memberSince}
                            </span>
                          )}
                        </span>
                        {invited ? (
                          <Chip tone="teal">Invited</Chip>
                        ) : (
                          <PillButton
                            size="sm"
                            onClick={() => onInvite(p)}
                            disabled={busyId !== null}
                            aria-label={`Invite ${p.name}, member since ${p.memberSince}`}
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
            </div>
          </div>
        ) : (
          <div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onSendEmail();
              }}
            >
              <label htmlFor={`${uid}-email`} className={LABEL_CLASS}>
                Email address
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  id={`${uid}-email`}
                  type="email"
                  value={email}
                  onChange={(e) => onEmailChange(e.target.value)}
                  maxLength={254}
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  inputMode="email"
                  className={`${INPUT_CLASS} min-w-0 flex-1`}
                />
                <PillButton
                  type="submit"
                  disabled={sending || email.trim().length < 3}
                  aria-busy={sending}
                  className="min-h-[44px] w-full sm:w-auto"
                >
                  {sending ? "Sending..." : "Send invitation"}
                </PillButton>
              </div>
            </form>
            <div className="mt-4" aria-live="polite">
              {emailState.status === "error" && <ErrorBox>{emailState.message}</ErrorBox>}
              {emailState.status === "sent" && (
                <p className="font-ft-body text-[16px] font-bold leading-snug text-ft-ink">
                  If that address has a Shithead account, the invitation is waiting for them. No account? Send them the
                  league link.
                </p>
              )}
            </div>
            <div className="mt-4 rounded-[18px] border-[3px] border-ft-ink bg-ft-face p-4">
              {share.kind === "ask" ? (
                <p className="font-ft-body text-[15px] font-medium leading-snug text-ft-ink/80">
                  Someone without an account joins this invite-only league with its invite code. Ask the league admin for it.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-ft-body text-[14px] font-bold uppercase tracking-[0.08em] text-ft-ink/60">
                      {share.kind === "link" ? "League link" : "Invite code"}
                    </p>
                    {share.kind === "code" && (
                      <p className="mt-1 break-all font-ft-display text-[26px] leading-none tracking-[0.16em]">{share.code}</p>
                    )}
                  </div>
                  <PillButton variant="secondary" onClick={onCopy} className="min-h-[44px] w-full sm:w-auto">
                    {copied ? "Copied" : share.kind === "link" ? "Copy link" : "Copy code"}
                  </PillButton>
                  <span role="status" className="sr-only">
                    {copied ? "Copied" : ""}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

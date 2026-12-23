import { PillButton } from "@/components/ui/PillButton";
import type { FriendsTab } from "@/lib/follows/rules";
import type { FriendRow } from "@/lib/follows/types";
import { levelLabel } from "@/lib/follows/labels";
import { PersonRow } from "./PersonRow";

/** One tab's list: loading, failed, or loaded (with a "Load more" while the server has more). */
export type ListState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ok"; rows: FriendRow[]; next: string | null; loadingMore: boolean; moreError: boolean };

export const TAB_LABEL: Record<FriendsTab, string> = { following: "Following", followers: "Followers" };
const TABS: FriendsTab[] = ["following", "followers"];

const EMPTY: Record<FriendsTab, { title: string; body: string }> = {
  following: {
    title: "Nobody yet",
    body: "Play a game, then follow the people you met at the table. They will show up here.",
  },
  followers: {
    title: "No followers yet",
    body: "When a player you have played with follows you, they show up here. You can follow them back.",
  },
};

/**
 * The Friends screen body (DEV-580): a real tablist FOLLOWING | FOLLOWERS and the list under it.
 * Presentational: `FriendsScreen` owns the requests. Followers rows end in a follow-back key.
 */
export function FriendsView({
  tab,
  onTab,
  lists,
  busyIds,
  notice,
  onToggle,
  onRetry,
  onLoadMore,
}: {
  tab: FriendsTab;
  onTab: (tab: FriendsTab) => void;
  lists: Record<FriendsTab, ListState>;
  busyIds: ReadonlySet<string>;
  /** A fixed-copy message about the last follow attempt, or null. */
  notice: string | null;
  onToggle: (row: FriendRow) => void;
  onRetry: (tab: FriendsTab) => void;
  onLoadMore: (tab: FriendsTab) => void;
}) {
  const state = lists[tab];
  const onKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    onTab(TABS[next]);
    document.getElementById(`friends-tab-${TABS[next]}`)?.focus();
  };

  return (
    <div>
      <div role="tablist" aria-label="Friends" className="grid grid-cols-2 gap-2">
        {TABS.map((t, i) => {
          const selected = t === tab;
          return (
            <button
              key={t}
              id={`friends-tab-${t}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="friends-panel"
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

      {notice && (
        <p role="alert" className="mt-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-pink px-3 py-2 font-ft-body text-[15px] font-bold">
          {notice}
        </p>
      )}

      <div id="friends-panel" role="tabpanel" aria-labelledby={`friends-tab-${tab}`} className="mt-4">
        {state.kind === "loading" && (
          <p role="status" className="font-ft-body text-[15px] font-bold text-ft-ink/70">
            Loading {TAB_LABEL[tab].toLowerCase()}…
          </p>
        )}

        {state.kind === "error" && (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="font-ft-body text-[15px] font-bold">Could not load this list.</p>
            <PillButton size="sm" onClick={() => onRetry(tab)} className="min-h-11">
              Try again
            </PillButton>
          </div>
        )}

        {state.kind === "ok" && state.rows.length === 0 && (
          <div className="rounded-[14px] border-[3px] border-dashed border-ft-ink/50 px-4 py-5 text-center">
            <p className="font-ft-display text-[20px] leading-tight">{EMPTY[tab].title}</p>
            <p className="mt-1 font-ft-body text-[15px] font-medium leading-snug text-ft-ink/75">{EMPTY[tab].body}</p>
            {tab === "following" && (
              <PillButton href="/play" size="sm" className="mt-4 min-h-11">
                Find a table
              </PillButton>
            )}
          </div>
        )}

        {state.kind === "ok" && state.rows.length > 0 && (
          <>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {state.rows.map((row) => (
                <PersonRow
                  key={row.id}
                  person={{
                    id: row.id,
                    name: row.name,
                    avatar: row.avatar,
                    metric: levelLabel(row.level),
                    following: tab === "followers" ? row.iFollow : undefined,
                  }}
                  busy={busyIds.has(row.id)}
                  onToggle={() => onToggle(row)}
                />
              ))}
            </ul>
            {state.moreError && (
              <p role="alert" className="mt-3 font-ft-body text-[15px] font-bold">
                Could not load more.
              </p>
            )}
            {state.next && (
              <PillButton variant="secondary" size="sm" disabled={state.loadingMore} onClick={() => onLoadMore(tab)} className="mt-4 min-h-11 w-full">
                {state.loadingMore ? "Loading…" : "Load more"}
              </PillButton>
            )}
          </>
        )}
      </div>
    </div>
  );
}

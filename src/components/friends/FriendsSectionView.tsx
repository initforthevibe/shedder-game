import Link from "next/link";
import type { FollowCounts, Suggestion } from "@/lib/follows/types";
import { countLabel, playedLabel } from "@/lib/follows/labels";
import { Chevron, PersonRow } from "./PersonRow";

export type SuggestionsState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ok"; suggestions: Suggestion[] };

function CountTile({ href, label, value }: { href: string; label: string; value: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-[64px] items-center justify-between gap-2 rounded-[14px] border-[3px] border-ft-ink bg-white/60 px-3 py-2 text-ft-ink no-underline"
    >
      <span>
        <span className="block font-ft-display text-[26px] leading-none">{value}</span>
        <span className="mt-1 block font-ft-body text-[13px] font-bold leading-tight text-ft-ink/70">{label}</span>
      </span>
      <Chevron />
    </Link>
  );
}

/**
 * The Friends section of the account page (DEV-580): two tiles (Following, Followers) that open the
 * Friends screen, and a "Played with" row of recent co-players you can follow. Presentational; the
 * counts come from the server page and the suggestions from `FriendsSection`.
 */
export function FriendsSectionView({
  counts,
  suggestions,
  followed,
  busyIds,
  notice,
  onToggle,
}: {
  /** Null when the counts could not be loaded (tiles show a dash). */
  counts: FollowCounts | null;
  suggestions: SuggestionsState;
  /** Suggestion ids followed from this row, so the key rests as "Following". */
  followed: ReadonlySet<string>;
  busyIds: ReadonlySet<string>;
  notice: string | null;
  onToggle: (s: Suggestion) => void;
}) {
  return (
    <section aria-labelledby="friends-title" className="mt-6 border-t-[3px] border-ft-ink/15 pt-6">
      <h2 id="friends-title" className="font-ft-display text-[26px] font-normal leading-none">
        Friends
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <CountTile href="/account/friends" label="Following" value={countLabel(counts?.following)} />
        <CountTile href="/account/friends?tab=followers" label="Followers" value={countLabel(counts?.followers)} />
      </div>

      <h3 className="mb-3 mt-6 font-ft-body text-[16px] font-bold">Played with</h3>
      {notice && (
        <p role="alert" className="mb-3 rounded-[14px] border-[3px] border-ft-ink bg-ft-pink px-3 py-2 font-ft-body text-[15px] font-bold">
          {notice}
        </p>
      )}
      {suggestions.kind === "loading" && (
        <p role="status" className="font-ft-body text-[14px] font-medium text-ft-ink/70">
          Looking for people you have played with…
        </p>
      )}
      {suggestions.kind === "error" && (
        <p className="font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">Could not load this list. Reload the page to try again.</p>
      )}
      {suggestions.kind === "ok" && suggestions.suggestions.length === 0 && (
        <p className="font-ft-body text-[14px] font-medium leading-snug text-ft-ink/70">
          Nobody new right now. Play a game and the people you met at the table show up here, ready to follow.
        </p>
      )}
      {suggestions.kind === "ok" && suggestions.suggestions.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {suggestions.suggestions.map((s) => (
            <PersonRow
              key={s.id}
              person={{ id: s.id, name: s.name, avatar: s.avatar, metric: playedLabel(s.lastPlayedAt), following: followed.has(s.id) }}
              busy={busyIds.has(s.id)}
              onToggle={() => onToggle(s)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

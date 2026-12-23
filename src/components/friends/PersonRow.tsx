import Link from "next/link";
import { Avatar } from "@/components/play/Avatar";
import { FollowKey } from "./FollowKey";

/** What one row shows: picture, name, one small metric, a chevron to the profile and optionally a follow key. */
export interface PersonRowData {
  id: string;
  name: string;
  avatar: string | null;
  /** One small line under the name ("Level 4", "Played November 2026"); null leaves it out. */
  metric: string | null;
  /** When set, the row ends in a Follow / Following key (follow-back, suggestions). */
  following?: boolean;
}

export function Chevron() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" className="flex-none text-ft-ink/60">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A friends-list row (DEV-580). The row body is a link to `/players/[id]`; the key sits beside it. */
export function PersonRow({
  person,
  busy,
  onToggle,
}: {
  person: PersonRowData;
  busy?: boolean;
  onToggle?: () => void;
}) {
  const showKey = person.following !== undefined && onToggle;
  return (
    <li className="flex items-center gap-2 rounded-[14px] border-[3px] border-ft-ink bg-white/60 pr-2 text-ft-ink">
      <Link
        href={`/players/${person.id}`}
        className="flex min-h-[64px] min-w-0 flex-1 items-center gap-3 px-3 py-2 no-underline"
      >
        <span
          aria-hidden
          className="grid size-12 flex-none place-items-center overflow-hidden rounded-full border-[3px] border-ft-ink bg-ft-gold text-[24px] leading-none shadow-[2px_2px_0_#1a1340]"
        >
          <Avatar value={person.avatar} size={48} className="grid h-full! w-full! place-items-center" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-ft-display text-[19px] leading-tight">{person.name}</span>
          {person.metric && (
            <span className="block truncate font-ft-body text-[13px] font-bold leading-tight text-ft-ink/65">{person.metric}</span>
          )}
        </span>
        {!showKey && <Chevron />}
      </Link>
      {showKey && <FollowKey following={person.following === true} busy={busy} onToggle={onToggle} name={person.name} />}
    </li>
  );
}

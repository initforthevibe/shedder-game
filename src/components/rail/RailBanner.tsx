import { PillButton } from "@/components/ui/PillButton";
import { RAIL_GUEST_COPY } from "@/lib/game/railErrors";

/**
 * The strip that stands where a player's action bar is, for someone on the rail (DEV-600): "You're on
 * the rail" with a Leave key. Two other lines replace it when they matter: reconnecting (a poll
 * failed, the table shown is the last one we have) and the next game (this table dealt again; Watch
 * opens it). Colours by function: Watch is gold, Join is teal, Leave is secondary.
 *
 * A guest (a signed-in non-member watching a public league) is told so ("Watching as a guest") and
 * gets one more key, Join league or Request to join, which opens the league page (that page owns the
 * join). It steps aside while the next game's Watch key is up, so the strip never needs a second row.
 */
export function RailBanner({
  leaveHref,
  watchers = null,
  reconnecting = false,
  nextGameHref = null,
  guestJoin = null,
}: {
  leaveHref: string;
  /** How many people are watching, or null while unknown. Shown from two. */
  watchers?: number | null;
  reconnecting?: boolean;
  /** Set once this table dealt another game: the link that opens it. */
  nextGameHref?: string | null;
  /** Set for a guest: where the join key goes, and whether it says Join or Request to join. */
  guestJoin?: { href: string; kind: "join" | "request" } | null;
}) {
  const guest = guestJoin !== null;
  const base = guest ? RAIL_GUEST_COPY.banner : "You're on the rail";
  const text = nextGameHref
    ? "Next game started"
    : reconnecting
      ? "Reconnecting…"
      : watchers !== null && watchers >= 2
        ? guest
          ? `${watchers} watching`
          : `On the rail · ${watchers} watching`
        : base;
  return (
    <div data-rail-strip className="flex min-h-[44px] w-full min-w-0 shrink-0 items-center justify-center gap-2 px-3 pt-1">
      <p
        role="status"
        aria-live="polite"
        className={`flex min-w-0 items-center gap-2 truncate rounded-full border-[3px] border-ft-ink px-3 py-1 text-[14px] font-extrabold text-ft-ink shadow-[0_3px_0_#0d0624] ${reconnecting && !nextGameHref ? "bg-ft-gold" : "bg-ft-cream"}`}
      >
        {reconnecting && !nextGameHref && (
          <span aria-hidden className="size-2 flex-none animate-pulse rounded-full bg-ft-red" />
        )}
        <span className="truncate">{text}</span>
      </p>
      {nextGameHref && (
        <PillButton href={nextGameHref} size="sm" variant="primary">
          Watch
        </PillButton>
      )}
      {guestJoin && !nextGameHref && (
        <PillButton href={guestJoin.href} size="sm" variant="go" className="flex-none whitespace-nowrap">
          {guestJoin.kind === "request" ? RAIL_GUEST_COPY.request : RAIL_GUEST_COPY.join}
          {guestJoin.kind === "join" && <span className="sr-only"> this league</span>}
        </PillButton>
      )}
      <PillButton href={leaveHref} size="sm" variant="secondary" className="flex-none">
        Leave
      </PillButton>
    </div>
  );
}

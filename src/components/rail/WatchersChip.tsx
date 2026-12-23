import { watchingLabel } from "@/lib/rail/liveStrip";

/**
 * "N watching" for the players of a league game (spec 2.4). Hidden at zero. A cream pill with an
 * eye, drawn small so it never competes with the table; it takes no taps.
 */
export function WatchersChip({ count }: { count: number }) {
  const label = watchingLabel(count);
  if (!label) return null;
  return (
    <p
      data-watchers-chip
      role="status"
      className="pointer-events-none m-0 inline-flex items-center gap-1.5 rounded-full border-[3px] border-ft-ink bg-ft-cream px-2.5 py-0.5 font-ft-body text-[13px] font-extrabold leading-tight text-ft-ink shadow-[0_3px_0_#0d0624]"
    >
      <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      {label}
    </p>
  );
}

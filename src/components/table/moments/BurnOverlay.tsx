import type { BurnCause, BurnPhase, StealRole } from "./burnMoment";
import { STEAL_LABEL } from "./burnMoment";
import { AvatarPill } from "../parts";
import { useTableSizes } from "../tableSizesContext";

/**
 * What TableCentre draws for a running burn moment (see moments/burnMoment.ts): the phase, the
 * card ids to ring, and the tag over the pile.
 */
export type BurnCentre = {
  phase: BurnPhase;
  highlightIds: readonly string[];
  tag: string;
  who: string;
  cause: BurnCause;
  key: number;
};

/**
 * The cause tag over the pile: one cream sticker (3px ink outline, hard shadow) with the cause in
 * display type and the player under it. A steal is bigger, so the turn being taken reads first.
 * Decorative (aria-hidden): `BurnAnnouncer` says it once.
 */
export function BurnTag({ tag, who, cause }: Pick<BurnCentre, "tag" | "who" | "cause">) {
  const { burn } = useTableSizes();
  const steal = cause === "steal";
  return (
    <span
      aria-hidden
      data-testid="burn-tag"
      className="ft-moment pointer-events-none flex max-w-[92vw] flex-col items-center rounded-xl border-[3px] border-ft-ink bg-ft-cream px-3 py-1 text-center text-ft-ink shadow-[3px_3px_0_#1a1340] [--ft-moment-ms:2500ms] [--ft-rot:-3deg]"
    >
      <span className={`whitespace-nowrap font-ft-display leading-none ${steal ? burn.tagSteal : burn.tag}`}>{tag}</span>
      <span className={`mt-0.5 font-ft-body font-bold leading-tight ${burn.who}`}>{who}</span>
    </span>
  );
}

/**
 * A steal's two avatar pills, in the Nominated pill's place for the length of the moment: a red
 * "Stole the turn" on the seat that played out of turn, a pink "Turn stolen" on the seat whose
 * turn it was. Same sizes as the joker pills (the longest texts).
 */
export function StealPill({ role }: { role: StealRole }) {
  const sz = useTableSizes();
  return (
    <AvatarPill className={`${role === "stealer" ? "bg-ft-red text-white!" : "bg-ft-pink"} ${sz.jokerPill}`}>
      {STEAL_LABEL[role]}
    </AvatarPill>
  );
}

/** Seat label words for a steal role (said once; the pill is aria-hidden). */
export const STEAL_SEAT_LABEL: Record<StealRole, string> = { stealer: "stole the turn", victim: "turn was stolen" };

/**
 * Screen-reader side of the moment: a polite live region, always mounted, text only while the
 * moment lasts. Keep it outside the stage's inert subtree.
 */
export function BurnAnnouncer({ text }: { text: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {text}
    </p>
  );
}

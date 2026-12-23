import { MysteryMark } from "@/components/ui/MysteryMark";
import { MYSTERY_ALT } from "@/lib/avatarMystery";

/** Small shapes for the journey screens: stars, a lock and a crown. All drawn, no emoji characters. */

const STAR_POINTS = "12,2.5 14.9,8.6 21.5,9.4 16.6,14 17.9,20.6 12,17.3 6.1,20.6 7.4,14 2.5,9.4 9.1,8.6";

export function StarShape({ filled, size = 18, className }: { filled: boolean; size?: number; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className={className}>
      <polygon
        points={STAR_POINTS}
        fill={filled ? "#f9c22e" : "#2a1d5c"}
        stroke="#1a1340"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Three stars in a row; `earned` of them are gold. Reads as "<n> of 3 stars" for screen readers. */
export function StarRow({ earned, size = 18, gap = "gap-0.5" }: { earned: number; size?: number; gap?: string }) {
  return (
    <span role="img" aria-label={`${earned} of 3 stars`} className={`inline-flex items-center ${gap}`}>
      {[1, 2, 3].map((n) => (
        <StarShape key={n} filled={n <= earned} size={size} />
      ))}
    </span>
  );
}

export function LockIcon({ size = 22 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size}>
      <path d="M7.5 10.5V8a4.5 4.5 0 019 0v2.5" fill="none" stroke="#1a1340" strokeWidth="3" strokeLinecap="round" />
      <rect x="4.5" y="10" width="15" height="11" rx="3" fill="#cfc6ee" stroke="#1a1340" strokeWidth="2.6" />
      <circle cx="12" cy="15.5" r="1.7" fill="#1a1340" />
    </svg>
  );
}

/** A small play triangle for the "Watch again" keys (DEV-906). Takes the text colour. */
export function PlayIcon({ size = 14 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 14 14" width={size} height={size} className="mr-1.5 inline-block flex-none align-[-2px]">
      <path d="M3 1.5 L12 7 L3 12.5 Z" fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function CrownIcon({ size = 26 }: { size?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 28 22" width={size} height={size * (22 / 28)}>
      <path d="M3 18 L2 6 L9 11 L14 3 L19 11 L26 6 L25 18 Z" fill="#f9c22e" stroke="#1a1340" strokeWidth="2.4" strokeLinejoin="round" />
      <rect x="3" y="17.5" width="22" height="3" rx="1" fill="#e0a21a" stroke="#1a1340" strokeWidth="2" />
    </svg>
  );
}

/** A picture in the felt ring used across the journey screens. `mystery` blurs it under a "?" (a premium character not unlocked yet). */
export function BotPicture({ src, name, size = 44, mystery = false }: { src: string; name: string; size?: number; mystery?: boolean }) {
  return (
    <span
      className={`inline-block flex-none overflow-hidden rounded-full border-[3px] border-ft-ink bg-[#6b3fa0] shadow-[2px_2px_0_#1a1340] ${mystery ? "ft-mystery" : ""}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={mystery ? MYSTERY_ALT : name} className="h-full w-full object-cover" />
      {mystery && <MysteryMark />}
    </span>
  );
}

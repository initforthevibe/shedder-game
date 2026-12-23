import { PlayingCard } from "@/components/ui/PlayingCard";
import { ShitheadRibbon } from "@/components/table/ShitheadRibbon";

/** Avatar circle, including its 3px ink outline, in px. */
const AVATAR = 240;
/** The key's side under the face (ink), like the buttons' --press depth, and the light purple rim round both. */
const DEPTH = 10;
const RIM = 3;
/** The buttons' rim colour (`--press-rim` in globals.css), so the portrait reads as one of the keys. */
const RIM_COLOUR = "#6a52c4";
const INK = "#1a1340";
/**
 * The key look of `.ft-press` (globals.css), scaled up for the portrait: the ink side below the face
 * (depth + the 3px outline), then a rim round the face and round the side. The rim is the
 * buttons' light purple, 3px instead of 2px so it reads at this size.
 */
const KEY_SHADOW = `0 ${DEPTH + 3}px 0 0 ${INK}, 0 0 0 ${RIM}px ${RIM_COLOUR}, 0 ${DEPTH + 3}px 0 ${RIM}px ${RIM_COLOUR}`;

/** Card backs fanned in front of the player: angle and sideways shift, from left to right. */
const FAN = [
  { rotate: -14, x: -30 },
  { rotate: 0, x: 0 },
  { rotate: 14, x: 30 },
];

/**
 * The homepage hero portrait: One Curl, last round's shithead, drawn as a key like the buttons (a
 * face with a thick ink side below it and the buttons' light purple rim round both), wearing the Shithead ribbon,
 * holding a hand of cards we see from the back. The cards are inside the circle and cropped by it,
 * so it reads as the player looking at their own hand across the table.
 */
export function HeroPortrait({ className }: { className?: string }) {
  return (
    <div className={className} style={{ width: AVATAR, height: AVATAR + DEPTH + 3 + RIM }}>
      <ShitheadRibbon show>
        <span
          className="relative block overflow-hidden rounded-full border-[3px] border-ft-ink"
          style={{ width: AVATAR, height: AVATAR, background: "#3f9a98", boxShadow: KEY_SHADOW }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mascot/one-curl.webp" alt="One Curl, the Shithead mascot, holding a hand of cards" className="h-full w-full object-cover" />
          {FAN.map((c, i) => (
            <span
              key={i}
              aria-hidden="true"
              className="absolute left-1/2 top-[70%] block origin-[50%_130%]"
              style={{ transform: `translateX(calc(-50% + ${c.x}px)) rotate(${c.rotate}deg)` }}
            >
              <PlayingCard card="A♠" faceDown back="red" size="md" decorative />
            </span>
          ))}
        </span>
      </ShitheadRibbon>
    </div>
  );
}

import { rarityFromSrc, ringClassFor } from "@/lib/avatarRing";
import { MysteryMark } from "@/components/ui/MysteryMark";
import { MYSTERY_ALT } from "@/lib/avatarMystery";
import type { AvatarRarity } from "@/lib/avatars";

/**
 * Circular avatar with ink ring and hard shadow. `size` is in pixels. The ring of a monthly (silver),
 * legendary (gold) or mythic (shimmering gold) character is drawn automatically from `src`
 * (`/avatars/<key>.webp`, DEV-595); `rarity` overrides it. A box-shadow, so the size does not change.
 * `mystery` draws the picture blurred under a "?" with a neutral alt and no ring (a premium character
 * the viewer has not unlocked, see avatarMystery.ts); the frame and size stay the same.
 */
export function AvatarRing({
  src,
  alt,
  size,
  bg = "#f9c22e",
  lazy,
  className,
  rarity,
  mystery = false,
}: {
  src: string;
  alt: string;
  size: number;
  bg?: string;
  /** Below-the-fold images: lazy-load and decode off the main thread. */
  lazy?: boolean;
  className?: string;
  rarity?: AvatarRarity;
  mystery?: boolean;
}) {
  return (
    <span
      className={`inline-block flex-none overflow-hidden rounded-full border-[3px] border-ft-ink shadow-[3px_3px_0_#1a1340] ${mystery ? "ft-mystery" : ringClassFor(rarity ?? rarityFromSrc(src))} ${className ?? ""}`}
      style={{ width: size, height: size, background: bg }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={mystery ? MYSTERY_ALT : alt}
        className="h-full w-full object-cover"
        {...(lazy ? { loading: "lazy" as const, decoding: "async" as const } : {})}
      />
      {mystery && <MysteryMark />}
    </span>
  );
}

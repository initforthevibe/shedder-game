import { badgeSrc } from "@/lib/achievements/badges";

/**
 * The badge picture of an achievement (`public/badges/<file>.webp`, 256px, DEV-595). Decorative: the
 * name is written next to it. Not earned: greyed and dimmed. An id without a badge draws nothing.
 */
export function BadgeImage({ id, size, locked = false }: { id: string; size: number; locked?: boolean }) {
  const src = badgeSrc(id);
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-badge={id}
      data-locked={locked || undefined}
      className={`flex-none object-contain ${locked ? "opacity-40 grayscale" : ""}`}
      style={{ width: size, height: size }}
    />
  );
}

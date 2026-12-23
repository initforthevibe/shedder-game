import { UPLOAD_AVATAR_PREFIX, avatarUrl } from "@/lib/avatars";

/**
 * A player's picture. Renders the clay character image for a known key, and
 * falls back to the raw string as text for legacy symbol avatars ("♠", "🂡", ...)
 * that may still be stored. Draws no border or ring: the call site owns the frame.
 * `size` is in pixels and is only used for the image; text inherits the parent's
 * (or `className`'s) font size so it looks exactly as it always did.
 */
export function Avatar({
  value,
  size,
  className,
}: {
  value: string | null | undefined;
  size: number;
  className?: string;
}) {
  const raw = value || "♠";
  const url = avatarUrl(raw);
  // An upload value whose file URL cannot be built must never print as text.
  const text = raw.startsWith(UPLOAD_AVATAR_PREFIX) ? "♠" : raw;

  if (!url) {
    return <span className={className}>{text}</span>;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={`shrink-0 rounded-full object-cover ${className ?? ""}`}
      style={{ width: size, height: size }}
    />
  );
}

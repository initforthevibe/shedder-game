import { STICKER_FONT } from "./stickerFont";

/**
 * Starburst sticker. Absolutely positioned (see `.ft-burst`); place it inside a
 * relative parent. Recolour with `className="[--ft-burst:#2fc4b2]"`.
 */
export function Burst({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className ? `ft-burst ${STICKER_FONT} ${className}` : `ft-burst ${STICKER_FONT}`}>
      {children}
    </div>
  );
}

import type { ReactNode } from "react";
import type { TableSkinId } from "@/lib/table/skins";

/**
 * The rim stickers of a boss table skin (DEV-1009): flat shapes in the house style (ink outline, a
 * hard offset shadow), placed in the felt's four corners, plus one faint centrepiece mark. Pure
 * decoration: tap-free and hidden from screen readers, drawn under every card and seat (the felt
 * grid comes after it in the tree), sized in percent of the felt so no layout moves.
 *
 * Density: "full" (corners and the centrepiece), "none" (landscape: colour and pattern only). On a
 * narrow felt (under 340px, the 320px phone) the container query drops the centrepiece, leaving the
 * corners only.
 */
const INK = "#1a1340";
const S = { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };

type Art = () => ReactNode;

const ART: Record<string, Art> = {
  mirrorBall: () => (
    <>
      <path d="M32 4v8" {...S} />
      <circle cx="32" cy="36" r="20" fill="#cfd6ea" {...S} />
      <path d="M12 36h40M32 16v40M17 25c10 4 20 4 30 0M17 47c10-4 20-4 30 0" fill="none" stroke={INK} strokeWidth={2} />
      <path d="M24 26l4 4M38 40l3 3" stroke="#fffdf4" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  sparkle: () => <path d="M32 6c3 14 8 19 22 22-14 3-19 8-22 22-3-14-8-19-22-22 14-3 19-8 22-22z" fill="#ff8fc0" {...S} />,
  bamboo: () => (
    <>
      <rect x="14" y="6" width="12" height="52" rx="5" fill="#7fae5a" {...S} />
      <rect x="34" y="14" width="12" height="44" rx="5" fill="#93c26b" {...S} />
      <path d="M14 24h12M14 42h12M34 30h12M34 46h12" stroke={INK} strokeWidth={2.5} />
      <path d="M46 20c6-6 10-6 14-4-4 6-8 7-14 4z" fill="#7fae5a" {...S} />
    </>
  ),
  stone: () => (
    <>
      <path d="M8 50c0-16 10-26 24-26s24 10 24 26z" fill="#9a958a" {...S} />
      <path d="M18 40c4-6 10-8 16-7" fill="none" stroke="#c9c4b6" strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  chips: () => (
    <>
      {[44, 34, 24].map((y, i) => (
        <g key={y}>
          <ellipse cx="32" cy={y} rx="22" ry="8" fill={["#dc3428", "#1f6fe0", "#fffdf4"][i]} {...S} />
          <path d={`M18 ${y - 3}l4 2M46 ${y - 3}l-4 2`} stroke={INK} strokeWidth={2} />
        </g>
      ))}
    </>
  ),
  dice: () => (
    <>
      <rect x="10" y="10" width="44" height="44" rx="10" fill="#fffdf4" {...S} transform="rotate(-10 32 32)" />
      {[[22, 22], [32, 32], [42, 42], [42, 22], [22, 42]].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill={INK} transform="rotate(-10 32 32)" />
      ))}
    </>
  ),
  candle: () => (
    <>
      <path d="M32 6c6 8 6 14 0 18-6-4-6-10 0-18z" fill="#f9c22e" {...S} />
      <rect x="22" y="24" width="20" height="30" rx="3" fill="#efe6cf" {...S} />
      <path d="M26 24v8" stroke="#d6cba9" strokeWidth={3} strokeLinecap="round" />
      <rect x="14" y="52" width="36" height="7" rx="3" fill="#6f5a8c" {...S} />
    </>
  ),
  cobweb: () => (
    <path d="M4 4l56 0M4 4l0 56M4 4l40 40M4 4l52 22M4 4l22 52M4 22c10 2 16-2 18-18M4 38c18 4 32-8 34-34M4 52c26 4 46-14 50-48" fill="none" stroke="#e8e0ff" strokeOpacity={0.55} strokeWidth={2} />
  ),
  bell: () => (
    <>
      <path d="M32 8a4 4 0 1 1 0 .1" {...S} fill="#f9c22e" />
      <path d="M16 44c0-18 6-30 16-30s16 12 16 30z" fill="#f9c22e" {...S} />
      <rect x="12" y="42" width="40" height="7" rx="3.5" fill="#e0a417" {...S} />
      <circle cx="32" cy="54" r="5" fill="#dc3428" {...S} />
    </>
  ),
  diamond: () => <path d="M32 6l20 26-20 26-20-26z" fill="#dc3428" {...S} />,
  fleur: () => (
    <>
      <path d="M32 6c8 8 8 18 0 26-8-8-8-18 0-26z" fill="#f9c22e" {...S} />
      <path d="M30 32c-14-6-24 4-16 12 4-6 10-6 16-4zM34 32c14-6 24 4 16 12-4-6-10-6-16-4z" fill="#f9c22e" {...S} />
      <rect x="20" y="40" width="24" height="6" rx="3" fill="#e0a417" {...S} />
      <path d="M32 46v12" {...S} />
    </>
  ),
  goblet: () => (
    <>
      <path d="M16 8h32c0 18-6 26-16 26S16 26 16 8z" fill="#f9c22e" {...S} />
      <path d="M32 34v14M20 56h24" {...S} />
      <circle cx="32" cy="18" r="4" fill="#dc3428" {...S} />
    </>
  ),
};

/** Corner art per skin: top-left, top-right, bottom-left, bottom-right; and the faint centrepiece. */
const SETS: Record<Exclude<TableSkinId, "felt">, { corners: [string, string, string, string]; centre: ReactNode }> = {
  disco: { corners: ["mirrorBall", "sparkle", "sparkle", "mirrorBall"], centre: <path d="M32 2c3 18 10 25 30 30-20 5-27 12-30 30-3-18-10-25-30-30 20-5 27-12 30-30z" fill="#ff8fc0" /> },
  monastery: { corners: ["bamboo", "stone", "stone", "bamboo"], centre: <circle cx="32" cy="32" r="24" fill="none" stroke="#e9debe" strokeWidth={6} strokeDasharray="130 40" strokeLinecap="round" /> },
  casino: { corners: ["chips", "dice", "dice", "chips"], centre: <path d="M32 4l24 28-24 28L8 32z" fill="#f9c22e" /> },
  mansion: { corners: ["cobweb", "candle", "candle", "cobweb"], centre: <path d="M44 8a26 26 0 1 0 12 40A22 22 0 0 1 44 8z" fill="#e8e0ff" /> },
  "town-hall": { corners: ["bell", "diamond", "diamond", "bell"], centre: <path d="M8 44c4-20 12-30 24-30s20 10 24 30c-8-6-16-8-24-8s-16 2-24 8zM8 44l-2 6M56 44l2 6M32 14v-6" fill="#f9c22e" stroke="#f9c22e" strokeWidth={3} /> },
  throne: { corners: ["fleur", "goblet", "goblet", "fleur"], centre: <path d="M12 10h40v20c0 16-10 24-20 28-10-4-20-12-20-28zM20 24l6-8 6 8 6-8 6 8v6H20z" fill="#f9c22e" /> },
};

const CORNER_POS = ["left-[3%] top-[3%]", "right-[3%] top-[3%]", "left-[3%] bottom-[3%]", "right-[3%] bottom-[3%]"] as const;
/** Mirror the right-hand corners so each pair faces into the table. */
const FLIP = [false, true, false, true] as const;

export function SkinStickers({ skin, density }: { skin: TableSkinId; density: "full" | "none" }) {
  if (skin === "felt" || density === "none") return null;
  const set = SETS[skin];
  return (
    <div aria-hidden data-skin-stickers={skin} className="pointer-events-none absolute inset-0 @container">
      <svg viewBox="0 0 64 64" className="absolute left-1/2 top-1/2 w-[34%] max-w-[220px] -translate-x-1/2 -translate-y-1/2 opacity-[0.1] @max-[340px]:hidden">
        {set.centre}
      </svg>
      {set.corners.map((key, i) => (
        <svg
          key={i}
          viewBox="0 0 64 64"
          className={`absolute ${CORNER_POS[i]} w-[13%] min-w-[34px] max-w-[64px] drop-shadow-[0_3px_0_#0d0624] ${FLIP[i] ? "-scale-x-100" : ""}`}
        >
          {ART[key]()}
        </svg>
      ))}
    </div>
  );
}

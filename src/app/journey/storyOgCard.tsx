import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { CREAM, GOLD, INK, OG_SIZE, StickerText, SuitPattern } from "../ogCard";

/** The Story Mode share card: Grandma and the Friendly Stranger on the felt, "Story Mode", "Find Grandma's stolen deck". */
export const STORY_OG_ALT = "Story Mode: find Grandma's stolen deck. Eleven levels, six bosses, three stars each.";

async function avatarSrc(key: string, px: number): Promise<string> {
  const file = await readFile(join(process.cwd(), `public/avatars/${key}.webp`));
  const png = await sharp(file).resize(px, px).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

function Ring({ src, size, bg, style }: { src: string; size: number; bg: string; style?: React.CSSProperties }) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 9999,
        border: `8px solid ${INK}`,
        background: bg,
        boxShadow: `10px 10px 0 ${INK}`,
        overflow: "hidden",
        display: "flex",
        position: "absolute",
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} width={size - 16} height={size - 16} alt="" style={{ objectFit: "cover" }} />
    </div>
  );
}

export async function renderStoryOgCard() {
  const [lilita, figtree, grandma, stranger] = await Promise.all([
    readFile(join(process.cwd(), "src/app/fonts/LilitaOne-Regular.ttf")),
    readFile(join(process.cwd(), "src/app/fonts/Figtree-ExtraBold.ttf")),
    avatarSrc("grandma", 400),
    avatarSrc("incognito", 260),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          position: "relative",
          background: "radial-gradient(circle at 28% 50%, #4a2488 0%, #24104a 55%, #170a33 100%)",
          fontFamily: "Figtree",
        }}
      >
        <SuitPattern />

        <div style={{ display: "flex", position: "relative", width: 470, height: 520, marginLeft: 70, flexShrink: 0 }}>
          <Ring src={grandma} size={400} bg="#3f9a98" style={{ left: 0, top: 0 }} />
          <Ring src={stranger} size={230} bg="#ff8fc0" style={{ left: 240, top: 270 }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginLeft: 40, transform: "rotate(-3deg)" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 800, color: CREAM, marginBottom: 14, letterSpacing: 2 }}>
            SHITHEAD
          </div>
          <StickerText text="Story Mode" size={120} outline={8} drop={9} />
          <div style={{ display: "flex", marginTop: 26, fontSize: 44, fontWeight: 800, color: GOLD }}>Find Grandma&apos;s stolen deck</div>
          <div style={{ display: "flex", marginTop: 18, fontSize: 30, fontWeight: 800, color: CREAM }}>
            11 levels · 6 bosses · 3 stars each
          </div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Lilita One", data: lilita, weight: 400, style: "normal" },
        { name: "Figtree", data: figtree, weight: 800, style: "normal" },
      ],
    },
  );
}

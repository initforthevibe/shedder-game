import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { copyText, isCleanCopyAtBuild } from "@/lib/copy/clean";

/** The share card (Open Graph and Twitter): One Curl on the felt, "Let's play shithead!". */
export const OG_SIZE = { width: 1200, height: 630 };
const CLEAN = isCleanCopyAtBuild();
export const OG_ALT = copyText("og.alt", CLEAN);

export const INK = "#1a1340";
export const GOLD = "#f9c22e";
export const CREAM = "#f6eed6";

/** Gold sticker text: an ink outline (copies in a ring) and a hard ink drop, like FtWordmark. */
export function StickerText({ text, size, outline, drop }: { text: string; size: number; outline: number; drop: number }) {
  const ring: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ring.push([Math.cos(a) * outline, Math.sin(a) * outline]);
  }
  const layer = (dx: number, dy: number, color: string, key: string) => (
    <div key={key} style={{ position: "absolute", left: dx, top: dy, color, display: "flex" }}>
      {text}
    </div>
  );
  return (
    <div style={{ position: "relative", display: "flex", fontFamily: "Lilita One", fontSize: size, lineHeight: 1 }}>
      {ring.map(([x, y], i) => layer(x, y + drop, INK, `d${i}`))}
      {ring.map(([x, y], i) => layer(x, y, INK, `o${i}`))}
      <div style={{ color: GOLD, display: "flex", position: "relative" }}>{text}</div>
    </div>
  );
}

// The felt's suit pattern (.ft-pat-suits) as paths: satori draws suit characters as colour emoji.
const SUIT_PATHS = [
  // spade
  "M12 2C9 6 4 9 4 13a4 4 0 0 0 7 2.6L10 21h4l-1-5.4A4 4 0 0 0 20 13c0-4-5-7-8-11z",
  // heart
  "M12 21C6 16 2 12.5 2 8.5A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 10 2.5C22 12.5 18 16 12 21z",
  // diamond
  "M12 2l7 10-7 10-7-10z",
  // club
  "M12 2a4 4 0 0 0-3.6 5.8A4 4 0 1 0 11 15l-1 6h4l-1-6a4 4 0 1 0 2.6-7.2A4 4 0 0 0 12 2z",
];

export function SuitPattern() {
  const cells = [];
  const step = 48; // one suit per 48px, like the 96px tile of four
  for (let row = -2; row < 18; row++) {
    for (let col = -2; col < 30; col++) {
      const d = SUIT_PATHS[(((row % 2) + 2) % 2) * 2 + (((col % 2) + 2) % 2)];
      cells.push(
        <path key={`${row}-${col}`} d={d} fill="rgba(255,255,255,0.06)" transform={`translate(${col * step + 12} ${row * step + 12}) scale(1.05)`} />,
      );
    }
  }
  return (
    <svg
      width={1400}
      height={830}
      viewBox="0 0 1400 830"
      style={{ position: "absolute", left: -100, top: -100, transform: "rotate(-8deg) scale(1.3)" }}
    >
      {cells}
    </svg>
  );
}

export async function renderOgCard() {
  const [lilita, figtree, mascot] = await Promise.all([
    readFile(join(process.cwd(), "src/app/fonts/LilitaOne-Regular.ttf")),
    readFile(join(process.cwd(), "src/app/fonts/Figtree-ExtraBold.ttf")),
    readFile(join(process.cwd(), "public/mascot/one-curl.webp")),
  ]);
  const mascotPng = await sharp(mascot).resize(420, 420).png().toBuffer();
  const mascotSrc = `data:image/png;base64,${mascotPng.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          position: "relative",
          background: "radial-gradient(circle at 30% 50%, #3d1f78 0%, #24104a 55%, #170a33 100%)",
          fontFamily: "Figtree",
        }}
      >
        <SuitPattern />

        {/* One Curl in the gold avatar ring, inside a dashed felt ring. */}
        <div
          style={{
            marginLeft: 90,
            width: 440,
            height: 440,
            borderRadius: 9999,
            border: "4px dashed rgba(246,238,214,0.35)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 380,
              height: 380,
              borderRadius: 9999,
              border: `8px solid ${INK}`,
              background: GOLD,
              boxShadow: `10px 10px 0 ${INK}`,
              overflow: "hidden",
              display: "flex",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={mascotSrc} width={364} height={364} alt="" style={{ objectFit: "cover" }} />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", marginLeft: 60, transform: "rotate(-3deg)" }}>
          <StickerText text="Let's play" size={92} outline={7} drop={7} />
          <div style={{ display: "flex", marginTop: 6 }}>
            <StickerText text={copyText("og.word", CLEAN)} size={138} outline={9} drop={10} />
          </div>
          <div style={{ display: "flex", marginTop: 34, fontSize: 36, fontWeight: 800, color: CREAM }}>
            {copyText("site.tagline", CLEAN)}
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

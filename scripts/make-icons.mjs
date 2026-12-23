// Builds every favicon and app icon from one smiley (the emote button's face, gold with a
// dark-gold outline). Run: node scripts/make-icons.mjs  (writes into public/).
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const GOLD = "#f9c22e";
const DARK_GOLD = "#8a5a00";
const INK = "#1a1340";
const FELT = "#2a1660";

/**
 * The smiley on a 24 grid. `outline` is the stroke width in grid units: thick on tiny icons so it
 * survives 16px, thinner on big ones. `scale` shrinks it around the centre (safe zones).
 */
function smiley({ outline, scale = 1 }) {
  const r = 12 - outline / 2 - 0.25;
  return `<g transform="translate(12 12) scale(${scale}) translate(-12 -12)">
    <circle cx="12" cy="12" r="${r}" fill="${GOLD}" stroke="${DARK_GOLD}" stroke-width="${outline}"/>
    <circle cx="8.8" cy="9.6" r="1.45" fill="${INK}"/>
    <circle cx="15.2" cy="9.6" r="1.45" fill="${INK}"/>
    <path d="M7.4 13.8c1.15 2.15 2.7 3.2 4.6 3.2s3.45-1.05 4.6-3.2" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>
  </g>`;
}

/** background: none, "rounded" (felt tile with corners) or "full" (felt to the edges). */
function svg({ outline, scale, background = "none" }) {
  const bg =
    background === "full"
      ? `<rect width="24" height="24" fill="${FELT}"/>`
      : background === "rounded"
        ? `<rect width="24" height="24" rx="5" fill="${FELT}"/>`
        : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${bg}${smiley({ outline, scale })}</svg>`;
}

const png = (markup, size) =>
  sharp(Buffer.from(markup), { density: Math.max(72, (size / 24) * 72) })
    .resize(size, size)
    .png()
    .toBuffer();

const small = svg({ outline: 2.4 });
const large = svg({ outline: 1.6, scale: 0.78, background: "rounded" });

const out = {
  "icon-16.png": await png(small, 16),
  "icon-32.png": await png(small, 32),
  "icon-96.png": await png(svg({ outline: 1.9 }), 96),
  "icon-192.png": await png(large, 192),
  "icon-512.png": await png(large, 512),
  // Maskable: the art stays inside the 80% safe circle, felt to every edge.
  "icon-512-maskable.png": await png(svg({ outline: 1.6, scale: 0.62, background: "full" }), 512),
  // iOS rounds the corners itself, so felt to the edges.
  "apple-icon.png": await png(svg({ outline: 1.6, scale: 0.74, background: "full" }), 180),
};
for (const [name, buf] of Object.entries(out)) await writeFile(`public/${name}`, buf);
await writeFile("public/icon.svg", svg({ outline: 2 }));

// favicon.ico: an ICO directory holding PNG images (16, 32, 48).
const icoImages = [
  [16, out["icon-16.png"]],
  [32, out["icon-32.png"]],
  [48, await png(small, 48)],
];
const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoImages.length, 4);
let offset = 6 + 16 * icoImages.length;
const entries = icoImages.map(([size, data]) => {
  const e = Buffer.alloc(16);
  e.writeUInt8(size, 0);
  e.writeUInt8(size, 1);
  e.writeUInt16LE(1, 4); // colour planes
  e.writeUInt16LE(32, 6); // bits per pixel
  e.writeUInt32LE(data.length, 8);
  e.writeUInt32LE(offset, 12);
  offset += data.length;
  return e;
});
await writeFile(
  "public/favicon.ico",
  Buffer.concat([header, ...entries, ...icoImages.map(([, d]) => d)]),
);
console.log("icons written:", [...Object.keys(out), "icon.svg", "favicon.ico"].join(", "));

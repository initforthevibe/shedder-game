import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { copyText, isCleanCopyAtBuild } from "@/lib/copy/clean";
import { OG_ALT, OG_SIZE, CREAM, StickerText, SuitPattern, renderOgCard } from "../../ogCard";
import { createServiceClient } from "@/lib/supabase/server";
import { getPublicPublished } from "@/lib/game/publishedRulesets";
import { rulesetLine } from "@/lib/game/customRuleset";

// The share card of one published ruleset (DEV-1282): its name on the felt, like the site card. It
// reads the database per request; when that fails, or the id is not a visible ruleset, it is the
// site card (a share link never gets a broken image).
export const alt = OG_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

const NAME_MAX = 40;
const CLEAN = isCleanCopyAtBuild();

/** One line of Lilita One has to fit about 1080px: about half an em per character. */
function nameFontSize(length: number): number {
  return Math.max(54, Math.min(130, Math.floor(1080 / (Math.max(length, 1) * 0.52))));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ruleset = await getPublicPublished(createServiceClient(), id);
    if (!ruleset) return await renderOgCard();
    const chars = Array.from(ruleset.name);
    const name = chars.length > NAME_MAX ? `${chars.slice(0, NAME_MAX - 1).join("").trimEnd()}…` : ruleset.name;
    const [lilita, figtree] = await Promise.all([
      readFile(join(process.cwd(), "src/app/fonts/LilitaOne-Regular.ttf")),
      readFile(join(process.cwd(), "src/app/fonts/Figtree-ExtraBold.ttf")),
    ]);
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            position: "relative",
            padding: "0 60px",
            background: "radial-gradient(circle at 30% 50%, #3d1f78 0%, #24104a 55%, #170a33 100%)",
            fontFamily: "Figtree",
          }}
        >
          <SuitPattern />
          <div style={{ display: "flex", transform: "rotate(-2deg)" }}>
            <StickerText text={copyText("og.rulesetKicker", CLEAN)} size={64} outline={5} drop={5} />
          </div>
          <div style={{ display: "flex", marginTop: 26, transform: "rotate(-2deg)" }}>
            <StickerText text={name} size={nameFontSize(Array.from(name).length)} outline={8} drop={9} />
          </div>
          <div style={{ display: "flex", marginTop: 40, fontSize: 34, fontWeight: 800, color: CREAM, maxWidth: 1080 }}>
            {rulesetLine(ruleset.ruleset)}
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
  } catch (error) {
    console.error("ruleset og image failed", error);
    return renderOgCard();
  }
}

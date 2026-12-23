import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../../..");
const ROOT = path.resolve(SRC, "..");
const ALLOWED = new Set(["src/lib/realtime/sharedChannel.ts"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name === "__tests__") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(e.name)) out.push(full);
  }
  return out;
}

describe("realtime channels", () => {
  it("only sharedChannel.ts opens or removes Supabase channels", () => {
    const offenders = walk(SRC)
      .map((f) => path.relative(ROOT, f).split(path.sep).join("/"))
      .filter((rel) => !ALLOWED.has(rel))
      .filter((rel) => {
        const text = readFileSync(path.join(ROOT, rel), "utf8");
        return text.includes(".channel(") || text.includes("removeChannel(");
      });
    expect(
      offenders,
      `Direct .channel( / removeChannel( in: ${offenders.join(", ")}. The browser client returns one shared channel per topic, so separate owners kill each other's listeners. Use subscribeRoom / subscribeRoomChat / subscribeRail / subscribeRailChat from src/lib/realtime/roomChannel.ts.`,
    ).toEqual([]);
  });

  it("the league rail's topics are built only by topics.ts (a hand-made `:rail` topic could skip the uuid check)", () => {
    const offenders = walk(SRC)
      .map((f) => path.relative(ROOT, f).split(path.sep).join("/"))
      .filter((rel) => rel !== "src/lib/realtime/topics.ts")
      .filter((rel) => /`room:\$\{[^}]+\}:rail(chat)?`/.test(readFileSync(path.join(ROOT, rel), "utf8")));
    expect(offenders, `Build rail topics with railTopic / railChatTopic (topics.ts): ${offenders.join(", ")}`).toEqual([]);
  });
});

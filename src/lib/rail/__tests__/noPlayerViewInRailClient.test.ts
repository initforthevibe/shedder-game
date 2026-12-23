import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Spec 2.8: nothing the rail client is made of may touch the players' views or the players' chat.
// Slice B / C create these paths; until then the test passes with nothing to scan (and says so).
const ROOT = process.cwd();
const TARGETS = ["src/components/rail", "src/lib/game/useRailGame.ts", "src/lib/chat/useRailChat.ts"];
const FORBIDDEN = [
  "subscribePlayerView", "playerViewTopic", "playerViewBody", "buildPlayerViewMessages",
  "subscribeRoomChat", "subscribeRoom", "useRoomChat",
];

function files(rel: string): string[] {
  const full = path.join(ROOT, rel);
  if (!existsSync(full)) return [];
  if (statSync(full).isFile()) return [rel];
  return readdirSync(full, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(rel, e.name)) : /\.tsx?$/.test(e.name) ? [path.join(rel, e.name)] : [],
  );
}

describe("the rail client never uses the player view or room chat helpers", () => {
  it("scans every rail client file for a forbidden identifier", () => {
    const offenders: string[] = [];
    for (const f of TARGETS.flatMap(files)) {
      const text = readFileSync(path.join(ROOT, f), "utf8");
      for (const name of FORBIDDEN) {
        if (new RegExp(`\\b${name}\\b`).test(text)) offenders.push(`${f}: ${name}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("the forbidden list is whole-word: subscribeRail and subscribeRailChat are fine", () => {
    expect(new RegExp("\\bsubscribeRoom\\b").test("subscribeRail(")).toBe(false);
    expect(new RegExp("\\bsubscribeRoomChat\\b").test("subscribeRailChat(")).toBe(false);
  });
});

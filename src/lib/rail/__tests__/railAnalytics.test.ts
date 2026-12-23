import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../../..");

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "__tests__") files(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

// Spec 2.7: rail events are anonymous. Only a fixed kind or source, never a league, room, game or player.
describe("rail analytics carry no ids", () => {
  const calls: { file: string; call: string }[] = [];
  for (const f of files(SRC)) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/track\(\s*"rail_[a-z_]+"[^;]*;/g)) calls.push({ file: path.relative(SRC, f), call: m[0] });
  }

  it("finds both rail events in the code", () => {
    const names = calls.map((c) => /"(rail_[a-z_]+)"/.exec(c.call)![1]).sort();
    expect(names).toEqual(["rail_chat_sent", "rail_started"]);
  });

  it("passes only `source` or `kind`, as one plain value", () => {
    for (const { file, call } of calls) {
      expect(call, file).toMatch(/^track\("rail_(started|chat_sent)", \{ (source|kind)(: [\w.]+)? \}\);$/);
    }
  });

  it("the catalogue types them with a fixed union and nothing else", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).toMatch(/rail_started: \{ source: "live_strip" \| "link" \| "public_league" \};/);
    expect(events).toMatch(/rail_chat_sent: \{ kind: "text" \| "emote" \};/);
  });

  it("the rail chat hook sends its message through the rail route, never the room chat route", () => {
    const hook = readFileSync(path.join(SRC, "lib/chat/useRailChat.ts"), "utf8");
    expect(hook).toContain("/rail/chat");
    expect(hook).not.toMatch(/api\/rooms\/\$\{roomId\}\/chat/);
    expect(hook).not.toMatch(/console\./);
  });
});

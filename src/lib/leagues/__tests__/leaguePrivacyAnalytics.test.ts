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

// League privacy tiers: the two events are anonymous. A level, never a league, request or player id.
describe("league privacy analytics carry no ids", () => {
  const calls: { file: string; call: string }[] = [];
  for (const f of files(SRC)) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/track\(\s*"league_(?:request_sent|level_changed)"[^;]*;/g)) calls.push({ file: path.relative(SRC, f), call: m[0] });
  }

  it("finds both events in the code", () => {
    const names = [...new Set(calls.map((c) => /"(league_[a-z_]+)"/.exec(c.call)![1]))].sort();
    expect(names).toEqual(["league_level_changed", "league_request_sent"]);
  });

  it("passes nothing, or only the new level as one plain value", () => {
    for (const { file, call } of calls) {
      expect(call, file).toMatch(/^track\("league_(request_sent"\)|level_changed", \{ to(: \w+)? \}\))\s*;$/);
    }
  });

  it("the catalogue types them with a fixed union and nothing else", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).toMatch(/league_request_sent: NoProps;/);
    expect(events).toMatch(/league_level_changed: \{ to: "invite_only" \| "request" \| "public" \};/);
  });
});

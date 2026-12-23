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

// Everything that handles a block or a report (DEV-592): the lib, the components, the routes.
const MODERATION_FILES = [
  ...files(path.join(SRC, "lib/moderation")),
  ...files(path.join(SRC, "components/moderation")),
  ...files(path.join(SRC, "app/api/blocks")),
  ...files(path.join(SRC, "app/api/reports")),
  ...files(path.join(SRC, "app/api/moderation")),
];

describe("block and report stay out of analytics and logs", () => {
  it("the analytics catalogue has no block or report event", () => {
    const events = readFileSync(path.join(SRC, "lib/analytics/events.ts"), "utf8");
    expect(events).not.toMatch(/block/i);
    expect(events).not.toMatch(/report/i);
  });

  it("no moderation file imports analytics, track() or PostHog", () => {
    expect(MODERATION_FILES.length).toBeGreaterThan(8);
    for (const f of MODERATION_FILES) {
      const text = readFileSync(f, "utf8");
      expect(text, f).not.toMatch(/lib\/analytics|posthog|\btrack\(/i);
    }
  });

  it("every console call logs a fixed string and at most an error code", () => {
    for (const f of MODERATION_FILES) {
      const text = readFileSync(f, "utf8");
      for (const call of text.match(/console\.\w+\([^;]*;/g) ?? []) {
        expect(call, f).toMatch(/^console\.error\("[^"$`]*"(, [\w.?]+\.code)?\);$/);
      }
    }
  });

  it("the new chat and name code never logs", () => {
    for (const f of [path.join(SRC, "lib/chat/filter.ts"), path.join(SRC, "lib/auth/name.ts")]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/console\./);
    }
  });
});

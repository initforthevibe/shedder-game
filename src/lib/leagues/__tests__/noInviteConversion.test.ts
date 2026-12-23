import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(process.cwd(), "src/lib/leagues/invitesLoad.ts"), "utf8");

describe("DEV-587 round 3: no invite conversion", () => {
  it("never rewrites a live invite to another inviter or clears via_email", () => {
    expect(src).not.toMatch(/via_email:\s*false/);
    expect(src).not.toMatch(/convert/i);
  });
  it("rewrites inviter_id in exactly one place: the revival of a row that is not live-pending-visible", () => {
    expect(src.match(/inviter_id: viewerId,\n\s+created_at/g)).toHaveLength(1);
  });
});

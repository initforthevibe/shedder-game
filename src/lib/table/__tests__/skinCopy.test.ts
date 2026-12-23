import { describe, expect, it } from "vitest";
import { cleanText } from "@/lib/copy/clean";
import { TABLE_SKINS } from "../skins";

describe("table skin copy in the clean build", () => {
  it("cleans every hint and name", () => {
    for (const s of TABLE_SKINS) for (const text of [s.name, s.hint ?? ""]) expect(cleanText(text)).not.toMatch(/shit/i);
  });
});

import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/auth/nextPath";
import { JOURNEY_PATH, journeyGateLinks } from "../gate";

describe("journeyGateLinks", () => {
  it("sends both keys through sign-up or sign-in and back to the journey", () => {
    expect(journeyGateLinks()).toEqual({
      create: "/join?next=%2Fjourney",
      signIn: "/login?next=%2Fjourney",
    });
  });

  it("the return path survives the safe-path check (a blocked prefix would drop it)", () => {
    expect(safeNextPath(JOURNEY_PATH)).toBe("/journey");
  });
});

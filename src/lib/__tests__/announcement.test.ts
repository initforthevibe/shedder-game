import { describe, expect, it } from "vitest";
import { announcementDismissed, type Announcement } from "../announcement";

const A: Announcement = { tag: "New", text: "Story Mode is here.", cta: "Play", href: "/journey" };

describe("announcementDismissed", () => {
  it("is false when nothing was closed", () => {
    expect(announcementDismissed(A, null)).toBe(false);
  });
  it("is true when this text was closed", () => {
    expect(announcementDismissed(A, A.text)).toBe(true);
  });
  it("shows a new announcement again after an older one was closed", () => {
    expect(announcementDismissed(A, "An older announcement.")).toBe(false);
  });
  it("is false without an announcement", () => {
    expect(announcementDismissed(null, A.text)).toBe(false);
  });
});

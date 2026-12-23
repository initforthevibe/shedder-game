import { describe, expect, it } from "vitest";
import {
  LANDSCAPE_MAX_HEIGHT,
  LANDSCAPE_MIN_HEIGHT,
  LANDSCAPE_QUERY,
  chatUnreadOnPanel,
  chatVisibleOnPanel,
  fitsTable,
  isLandscapePhone,
  landscapeTooShort,
  panelWidth,
  tableLayoutFor,
} from "../tableLayout";

describe("fitsTable", () => {
  it.each([
    [2, true],
    [4, true],
    [5, false],
    [8, false],
  ])("%i seats -> %s", (seats, fits) => {
    expect(fitsTable(seats)).toBe(fits);
  });
});

describe("tableLayoutFor", () => {
  it("maps the breakpoint to a layout", () => {
    expect(tableLayoutFor(true)).toBe("desktop");
    expect(tableLayoutFor(false)).toBe("phone");
  });

  it("gives a sideways phone the landscape layout, and desktop always wins", () => {
    expect(tableLayoutFor(false, true)).toBe("landscape");
    expect(tableLayoutFor(false, false)).toBe("phone");
    expect(tableLayoutFor(true, true)).toBe("desktop");
  });
});

describe("isLandscapePhone", () => {
  it.each([
    [874, 402, "iPhone 17 Pro"],
    [874, 330, "iPhone 17 Pro with Safari's bars"],
    [956, 440, "iPhone 17 Pro Max"],
    [932, 430, "iPhone 15 Pro Max"],
    [844, 390, "iPhone 14"],
    [812, 375, "iPhone X, 13 mini"],
    [667, 375, "iPhone SE"],
    [740, 360, "Android"],
    [915, 412, "Android Pro"],
    [800, 300, "a short window"],
  ])("%ix%i (%s) is a landscape phone", (w, h) => {
    expect(isLandscapePhone(w, h)).toBe(true);
  });

  it.each([
    [375, 812, "iPhone portrait"],
    [430, 932, "iPhone Max portrait"],
    [412, 915, "Android portrait"],
    [1024, 768, "iPad landscape"],
    [1180, 820, "iPad Air landscape"],
    [1280, 800, "desktop"],
    [1440, 900, "desktop"],
    [1024, 400, "a wide, short desktop window (desktop wins at 1024)"],
    [960, 600, "a small tablet: too tall for the sideways phone"],
    [768, 1024, "iPad portrait"],
    [500, 500, "square"],
  ])("%ix%i (%s) is not", (w, h) => {
    expect(isLandscapePhone(w, h)).toBe(false);
  });

  it("switches exactly at the height and width limits", () => {
    expect(isLandscapePhone(900, LANDSCAPE_MAX_HEIGHT)).toBe(true);
    expect(isLandscapePhone(900, LANDSCAPE_MAX_HEIGHT + 1)).toBe(false);
    expect(isLandscapePhone(1023, 400)).toBe(true);
    expect(isLandscapePhone(1024, 400)).toBe(false);
    expect(isLandscapePhone(401, 400)).toBe(true);
    expect(isLandscapePhone(400, 400)).toBe(false);
  });

  it("has a media query with the same limits", () => {
    expect(LANDSCAPE_QUERY).toBe("(orientation: landscape) and (max-height: 520px) and (max-width: 1023px)");
  });
});

describe("landscapeTooShort", () => {
  it("asks to rotate only under the minimum height", () => {
    expect(landscapeTooShort(LANDSCAPE_MIN_HEIGHT - 1)).toBe(true);
    expect(landscapeTooShort(LANDSCAPE_MIN_HEIGHT)).toBe(false);
    expect(landscapeTooShort(330)).toBe(false);
    expect(landscapeTooShort(250)).toBe(true);
  });
});

describe("panelWidth", () => {
  it.each([
    [1024, 320],
    [1200, 320],
    [1279, 320],
    [1280, 360],
    [1920, 360],
  ])("is %ipx wide viewport -> %ipx panel", (viewport, expected) => {
    expect(panelWidth(viewport)).toBe(expected);
  });
});

describe("chatUnreadOnPanel", () => {
  it("shows only on the Rules tab with new messages", () => {
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 1, tab: "rules" })).toBe(true);
  });
  it("is quiet while the Chat tab is shown", () => {
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 1, tab: "chat" })).toBe(false);
  });
  it("is quiet when everything is seen", () => {
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 3, tab: "rules" })).toBe(false);
    expect(chatUnreadOnPanel({ messageCount: 0, seenCount: 4, tab: "rules" })).toBe(false);
  });
});

describe("collapsed side panel", () => {
  it("shows the unread dot on the rail, whichever tab was last selected", () => {
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 1, tab: "chat", collapsed: true })).toBe(true);
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 1, tab: "rules", collapsed: true })).toBe(true);
    expect(chatUnreadOnPanel({ messageCount: 3, seenCount: 3, tab: "chat", collapsed: true })).toBe(false);
  });
  it("counts chat as read only on the Chat tab of an open panel", () => {
    expect(chatVisibleOnPanel({ tab: "chat", collapsed: false })).toBe(true);
    expect(chatVisibleOnPanel({ tab: "chat", collapsed: true })).toBe(false);
    expect(chatVisibleOnPanel({ tab: "rules", collapsed: false })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { parseSidePanelCollapsed, SIDE_PANEL_KEY } from "../sidePanelPref";

describe("side panel preference", () => {
  it("is stored under shithead.sidePanel", () => {
    expect(SIDE_PANEL_KEY).toBe("shithead.sidePanel");
  });
  it("collapses only on the exact value", () => {
    expect(parseSidePanelCollapsed("collapsed")).toBe(true);
    expect(parseSidePanelCollapsed("open")).toBe(false);
    expect(parseSidePanelCollapsed(null)).toBe(false);
    expect(parseSidePanelCollapsed("COLLAPSED")).toBe(false);
  });
});

import { describe, expect, it, vi } from "vitest";
import { haptic, isNativeApp, nativeShare, type NativeEnv } from "../native";

describe("isNativeApp", () => {
  it("is false on the web, including with no window at all", () => {
    expect(isNativeApp()).toBe(false);
    expect(isNativeApp({})).toBe(false);
    expect(isNativeApp({ navigator: { userAgent: "Mozilla/5.0" } })).toBe(false);
    expect(isNativeApp({ Capacitor: { isNativePlatform: () => false } })).toBe(false);
  });
  it("is true for the user agent token or a native Capacitor platform", () => {
    expect(isNativeApp({ navigator: { userAgent: "Mozilla/5.0 Shedder/1.0" } })).toBe(true);
    expect(isNativeApp({ Capacitor: { isNativePlatform: () => true } })).toBe(true);
  });
  it("never throws", () => {
    const hostile = { Capacitor: { isNativePlatform: () => { throw new Error("boom"); } } } as NativeEnv;
    expect(isNativeApp(hostile)).toBe(false);
  });
});

describe("haptic", () => {
  it("is a no-op without the plugin", () => {
    expect(haptic("light")).toBe(false);
    expect(haptic("success", {})).toBe(false);
    expect(haptic("warning", { Capacitor: {} })).toBe(false);
    expect(haptic("light", { Capacitor: { Plugins: {} } })).toBe(false);
    expect(haptic("light", { Capacitor: { Plugins: { Haptics: {} } } })).toBe(false);
  });
  it("calls impact for light and notification for success and warning", () => {
    const impact = vi.fn();
    const notification = vi.fn();
    const env: NativeEnv = { Capacitor: { Plugins: { Haptics: { impact, notification } } } };
    expect(haptic("light", env)).toBe(true);
    expect(impact).toHaveBeenCalledWith({ style: "LIGHT" });
    expect(haptic("success", env)).toBe(true);
    expect(notification).toHaveBeenLastCalledWith({ type: "SUCCESS" });
    expect(haptic("warning", env)).toBe(true);
    expect(notification).toHaveBeenLastCalledWith({ type: "WARNING" });
  });
  it("never throws, whether the plugin throws or rejects", async () => {
    const throwing: NativeEnv = { Capacitor: { Plugins: { Haptics: { impact: () => { throw new Error("x"); } } } } };
    expect(haptic("light", throwing)).toBe(false);
    const rejecting: NativeEnv = { Capacitor: { Plugins: { Haptics: { notification: () => Promise.reject(new Error("x")) } } } };
    expect(haptic("warning", rejecting)).toBe(true);
    await Promise.resolve(); // an unhandled rejection would fail the run
  });
});

describe("nativeShare", () => {
  it("is false without the plugin, so the caller falls back to the web share", async () => {
    expect(await nativeShare({ text: "hi" })).toBe(false);
    expect(await nativeShare({ text: "hi" }, { Capacitor: { Plugins: {} } })).toBe(false);
  });
  it("opens the share sheet with the data", async () => {
    const share = vi.fn().mockResolvedValue({});
    const ok = await nativeShare({ title: "T", text: "X", url: "https://shithead.eu/room/1" }, { Capacitor: { Plugins: { Share: { share } } } });
    expect(ok).toBe(true);
    expect(share).toHaveBeenCalledWith({ title: "T", text: "X", url: "https://shithead.eu/room/1", dialogTitle: "T" });
  });
  it("is false, not a throw, when the sheet fails or is cancelled", async () => {
    const share = vi.fn().mockRejectedValue(new Error("cancelled"));
    expect(await nativeShare({ text: "x" }, { Capacitor: { Plugins: { Share: { share } } } })).toBe(false);
  });
});

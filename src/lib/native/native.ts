/**
 * The native seam (DEV-597). The Shedder app is a Capacitor wrapper of this site; these helpers are
 * the only places the web code touches the native side. Everything is feature-detected and never
 * throws, so on the web (no `window.Capacitor`, no user agent token) every call is a no-op.
 */
import { APP_UA_TOKEN } from "@/lib/copy/clean";

export type HapticKind = "light" | "success" | "warning";

interface HapticsPlugin {
  impact?: (o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }) => unknown;
  notification?: (o: { type: "SUCCESS" | "WARNING" | "ERROR" }) => unknown;
}

interface SharePlugin {
  share?: (o: { title?: string; text?: string; url?: string; dialogTitle?: string }) => unknown;
}

export interface CapacitorLike {
  isNativePlatform?: () => boolean;
  Plugins?: { Haptics?: HapticsPlugin; Share?: SharePlugin };
}

/** The slice of `window` the seam reads, so tests can pass a plain object. */
export interface NativeEnv {
  Capacitor?: CapacitorLike;
  navigator?: { userAgent?: string };
}

function currentEnv(): NativeEnv {
  return typeof window === "undefined" ? {} : (window as unknown as NativeEnv);
}

/** Inside the Shedder app: the wrapper's user agent token, or Capacitor reporting a native platform. */
export function isNativeApp(env: NativeEnv = currentEnv()): boolean {
  try {
    if (env.navigator?.userAgent?.includes(APP_UA_TOKEN)) return true;
    return env.Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}

/** A short tap of feedback. Returns whether a native call was made. Never throws. */
export function haptic(kind: HapticKind, env: NativeEnv = currentEnv()): boolean {
  try {
    const h = env.Capacitor?.Plugins?.Haptics;
    if (!h) return false;
    if (kind === "light") {
      if (typeof h.impact !== "function") return false;
      void Promise.resolve(h.impact({ style: "LIGHT" })).catch(() => {});
      return true;
    }
    if (typeof h.notification !== "function") return false;
    void Promise.resolve(h.notification({ type: kind === "success" ? "SUCCESS" : "WARNING" })).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export interface NativeShareData {
  title?: string;
  text?: string;
  url?: string;
}

/**
 * The native share sheet through the Capacitor Share plugin. Resolves true when the sheet was
 * opened, false when there is no plugin (the caller falls back to `navigator.share` or a link) or
 * it failed. Never throws.
 */
export async function nativeShare(data: NativeShareData, env: NativeEnv = currentEnv()): Promise<boolean> {
  try {
    const s = env.Capacitor?.Plugins?.Share;
    if (!s || typeof s.share !== "function") return false;
    await s.share({ ...data, dialogTitle: data.title });
    return true;
  } catch {
    return false;
  }
}

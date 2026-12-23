import { useSyncExternalStore } from "react";

/** Per-device choice to collapse the desktop Chat/Rules panel to a slim rail. Open by default. */
export const SIDE_PANEL_KEY = "shithead.sidePanel";

/** Only the exact string "collapsed" collapses the panel. */
export function parseSidePanelCollapsed(raw: string | null): boolean {
  return raw === "collapsed";
}

const listeners = new Set<() => void>();

function read(): boolean {
  try {
    return parseSidePanelCollapsed(window.localStorage.getItem(SIDE_PANEL_KEY));
  } catch {
    return false; // private mode / blocked storage
  }
}

function setCollapsed(collapsed: boolean): void {
  try {
    window.localStorage.setItem(SIDE_PANEL_KEY, collapsed ? "collapsed" : "open");
  } catch {
    // storage unavailable: nothing to persist
  }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SIDE_PANEL_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** Whether this device keeps the side panel collapsed, plus a setter. Server snapshot: open. */
export function useSidePanelCollapsed(): [boolean, (collapsed: boolean) => void] {
  const collapsed = useSyncExternalStore(subscribe, read, () => false);
  return [collapsed, setCollapsed];
}

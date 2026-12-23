"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import type { TableLayout } from "./tableLayout";
import { LARGE_MIN_HEIGHT, MID_MIN_HEIGHT, sizeTierFor, tableSizes, type SizeTier, type TableSizes } from "./tableSizes";

const PHONE_SIZES = tableSizes("phone");
const SizesContext = createContext<TableSizes>(PHONE_SIZES);

/** The sizes the felt table's pieces read. Without a provider (the style guide) this is the phone's. */
export function useTableSizes(): TableSizes {
  return useContext(SizesContext);
}

export const TableSizesProvider = SizesContext.Provider;

const QUERY_LARGE = `(min-height: ${LARGE_MIN_HEIGHT}px)`;
const QUERY_MID = `(min-height: ${MID_MIN_HEIGHT}px)`;

function subscribeHeight(onChange: () => void) {
  const queries = [window.matchMedia(QUERY_LARGE), window.matchMedia(QUERY_MID)];
  queries.forEach((mq) => mq.addEventListener("change", onChange));
  return () => queries.forEach((mq) => mq.removeEventListener("change", onChange));
}
/** The phone never reads the window: nothing to subscribe to. */
const subscribeNever = () => () => {};

function desktopTier(): SizeTier {
  // The two thresholds stand for a window height (the media queries are the only reading of it).
  const h = window.matchMedia(QUERY_LARGE).matches ? LARGE_MIN_HEIGHT : window.matchMedia(QUERY_MID).matches ? MID_MIN_HEIGHT : 0;
  return sizeTierFor("desktop", h);
}

/** The size tier for this layout and window height. On the phone it does not subscribe to anything. */
export function useSizeTier(layout: TableLayout): SizeTier {
  return useSyncExternalStore(
    layout === "desktop" ? subscribeHeight : subscribeNever,
    layout === "desktop" ? desktopTier : () => sizeTierFor(layout, 0),
    () => (layout === "desktop" ? "desktop" : sizeTierFor(layout, 0)),
  );
}

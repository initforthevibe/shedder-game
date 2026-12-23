"use client";

import { useSyncExternalStore } from "react";
import { LANDSCAPE_QUERY } from "@/components/table/tableLayout";

const DESKTOP_QUERY = "(min-width: 1024px)";

/** Which window the journey sheets are drawn for: a phone column, a landscape phone or a desktop. */
export type LayoutKind = { desktop: boolean; landscape: boolean };

const PHONE: LayoutKind = { desktop: false, landscape: false };
let cache: LayoutKind = PHONE;

function read(): LayoutKind {
  const desktop = window.matchMedia(DESKTOP_QUERY).matches;
  const landscape = window.matchMedia(LANDSCAPE_QUERY).matches;
  if (cache.desktop !== desktop || cache.landscape !== landscape) cache = { desktop, landscape };
  return cache;
}

function subscribe(onChange: () => void): () => void {
  const queries = [window.matchMedia(DESKTOP_QUERY), window.matchMedia(LANDSCAPE_QUERY)];
  queries.forEach((mq) => mq.addEventListener("change", onChange));
  return () => queries.forEach((mq) => mq.removeEventListener("change", onChange));
}

/** The window kind, following the same breakpoints as the table. Server snapshot: phone. */
export function useLayoutKind(): LayoutKind {
  return useSyncExternalStore(subscribe, read, () => PHONE);
}

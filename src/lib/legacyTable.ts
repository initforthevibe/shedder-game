/** Leftovers of the arcade table (removed 2026-11-14): its per-device skin key and `?table=`. */
export const LEGACY_TABLE_SKIN_KEY = "shithead.tableSkin";

/**
 * The address without the `table` parameter: same path, the other parameters untouched and in
 * order (kept as written, not re-encoded), same hash. Null when there was no `table` parameter.
 */
export function urlWithoutTableParam(pathname: string, search: string, hash: string): string | null {
  const parts = search.replace(/^\?/, "").split("&").filter((p) => p !== "");
  const kept = parts.filter((p) => p.split("=")[0] !== "table");
  if (kept.length === parts.length) return null;
  return `${pathname}${kept.length ? `?${kept.join("&")}` : ""}${hash}`;
}

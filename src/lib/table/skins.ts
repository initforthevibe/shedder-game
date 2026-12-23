import type { JourneyProgress } from "@/lib/journey/progress";

/**
 * Table skins (DEV-1009, spec docs/superpowers/specs/2026-11-29-boss-table-skins-design.md).
 * Pure data and rules, shared by the browser (lock marks, the felt) and the server (the save check).
 *
 * A boss skin is unlocked by beating its boss level at any star; the default felt is always owned.
 * Unlocks are derived from journey progress, never stored. A boss level always shows its own skin.
 */
export const TABLE_SKIN_IDS = ["felt", "disco", "monastery", "casino", "mansion", "town-hall", "throne"] as const;
export type TableSkinId = (typeof TABLE_SKIN_IDS)[number];

export interface TableSkin {
  id: TableSkinId;
  name: string;
  /** "Beat <boss>" for a boss skin, null for the default felt. */
  hint: string | null;
  /** The boss level that unlocks it (its `themeId` equals the id), null for the default felt. */
  level: number | null;
  /** The felt surface. */
  felt: string;
  /** An inner rail drawn inside the ink outline; "transparent" for none. */
  rim: string;
  /** The dashed inner line. */
  dash: string;
  /** The `.ft-pat-*` overlay class (globals.css). */
  pattern: string;
}

export const TABLE_SKINS: readonly TableSkin[] = [
  { id: "felt", name: "Purple felt", hint: null, level: null, felt: "#3d1f78", rim: "transparent", dash: "rgb(255 255 255 / 0.10)", pattern: "ft-pat-suits" },
  { id: "disco", name: "Disco floor", hint: "Beat Glitter", level: 5, felt: "#3a1158", rim: "#ff8fc0", dash: "rgb(255 143 192 / 0.22)", pattern: "ft-pat-tiles" },
  { id: "monastery", name: "Zen garden", hint: "Beat Harambe", level: 6, felt: "#2c4640", rim: "#b9a77a", dash: "rgb(233 222 190 / 0.18)", pattern: "ft-pat-sand" },
  { id: "casino", name: "Casino baize", hint: "Beat Card Shark", level: 8, felt: "#0f5a3c", rim: "#f9c22e", dash: "rgb(249 194 46 / 0.22)", pattern: "ft-pat-baize" },
  { id: "mansion", name: "Haunted parlour", hint: "Beat The Reaper", level: 9, felt: "#1d1528", rim: "#6f5a8c", dash: "rgb(200 180 255 / 0.14)", pattern: "ft-pat-velvet" },
  { id: "town-hall", name: "Jester's hall", hint: "Beat The Jester", level: 10, felt: "#1f2b5e", rim: "#dc3428", dash: "rgb(249 194 46 / 0.20)", pattern: "ft-pat-harlequin" },
  { id: "throne", name: "Golden throne", hint: "Beat Lord Shithead", level: 11, felt: "#5a1122", rim: "#f9c22e", dash: "rgb(249 194 46 / 0.24)", pattern: "ft-pat-damask" },
];

export const DEFAULT_SKIN: TableSkinId = "felt";

export function isTableSkinId(x: unknown): x is TableSkinId {
  return typeof x === "string" && (TABLE_SKIN_IDS as readonly string[]).includes(x);
}

export function skinById(id: TableSkinId): TableSkin {
  return TABLE_SKINS.find((s) => s.id === id) ?? TABLE_SKINS[0];
}

export function unlockedTableSkins(progress: JourneyProgress): Set<TableSkinId> {
  const owned = new Set<TableSkinId>([DEFAULT_SKIN]);
  for (const s of TABLE_SKINS) if (s.level !== null && (progress[s.level] ?? 0) >= 1) owned.add(s.id);
  return owned;
}

export function ownsSkin(progress: JourneyProgress, id: TableSkinId): boolean {
  return unlockedTableSkins(progress).has(id);
}

/** The skin a boss level forces, or null for a road level. */
export function bossSkinFor(levelId: number): TableSkinId | null {
  return TABLE_SKINS.find((s) => s.level === levelId)?.id ?? null;
}

/** A forced (boss) skin beats the player's own pick. */
export function effectiveSkin(forced: TableSkinId | null, picked: TableSkinId): TableSkinId {
  return forced ?? picked;
}

function luminance(hex: string): number {
  const n = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

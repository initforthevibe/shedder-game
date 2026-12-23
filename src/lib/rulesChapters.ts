import type { Tone } from "@/components/ui/tone";

export type ChapterSlug =
  | "setup"
  | "card-types"
  | "special-cards"
  | "base-rules"
  | "variants"
  | "prison-rules"
  | "quick-ref";

export interface RulesChapter {
  slug: ChapterSlug;
  title: string;
  /** Card shown on the chapter's index card, e.g. "A♠". */
  card: string;
  tone: Tone;
}

export const RULES_CHAPTERS: RulesChapter[] = [
  { slug: "setup", title: "Setup", card: "A♠", tone: "cream" },
  { slug: "card-types", title: "Card types", card: "2♦", tone: "teal" },
  { slug: "special-cards", title: "Special cards", card: "10♣", tone: "pink" },
  { slug: "base-rules", title: "Base rules", card: "5♥", tone: "cream" },
  { slug: "variants", title: "Variants", card: "9♠", tone: "gold" },
  { slug: "prison-rules", title: "Prison rules", card: "8♦", tone: "blue" },
  { slug: "quick-ref", title: "Quick ref", card: "J♥", tone: "cream" },
];

/** Map an old homepage anchor (`#setup`) to its `/rules` path; null for anything else. */
export function legacyHashToRulesPath(hash: string): string | null {
  if (!hash.startsWith("#")) return null;
  const slug = hash.slice(1);
  return RULES_CHAPTERS.some((c) => c.slug === slug) ? `/rules#${slug}` : null;
}

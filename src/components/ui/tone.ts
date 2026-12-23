export type Tone = "panel" | "cream" | "gold" | "teal" | "pink" | "blue" | "hero";
export type Pattern = "suits" | "stripes" | "check" | "dots" | "sunburst";

/** Background + readable text colour for each tone (shared by Tile and Stamp). */
export const TONE_CLASS: Record<Tone, string> = {
  panel: "bg-ft-panel text-ft-text",
  cream: "bg-ft-cream text-ft-ink",
  gold: "bg-ft-gold text-ft-ink",
  teal: "bg-ft-teal text-ft-ink",
  pink: "bg-ft-pink text-ft-ink",
  blue: "bg-ft-blue text-white",
  hero: "bg-ft-hero text-white",
};

export const PATTERN_CLASS: Record<Pattern, string> = {
  suits: "ft-pat-suits",
  stripes: "ft-pat-stripes",
  check: "ft-pat-check",
  dots: "ft-pat-dots",
  sunburst: "ft-pat-sunburst",
};

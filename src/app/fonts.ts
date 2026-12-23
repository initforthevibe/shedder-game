import localFont from "next/font/local";

// Served from the repo (src/app/fonts, latin subset, SIL Open Font License), so a build never
// needs to reach Google Fonts.
export const lilita = localFont({
  src: "./fonts/LilitaOne-latin.woff2",
  weight: "400",
  variable: "--font-lilita",
});

export const figtree = localFont({
  src: "./fonts/Figtree-latin-var.woff2",
  weight: "400 800",
  variable: "--font-figtree",
});

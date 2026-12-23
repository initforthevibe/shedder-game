// The one place for the site's public facts and its indexable pages (SEO and GEO foundations).
// Plain data, no React: sitemap.ts, robots.ts, llms.txt, the page metadata and the JSON-LD all read it,
// so they cannot drift apart. Add a public page here and it shows up in all of them.
import { LEGAL_UPDATED } from "../../../content/legal";

export const SITE_URL = "https://www.shithead.eu";
export const SITE_NAME = "shithead.eu";
export const CONTACT_EMAIL = "contact@shithead.eu";

/** Home page (and default) meta description: what it is, who it is for, what it costs. 140 to 160 characters. */
export const HOME_DESCRIPTION =
  "Play Shithead online for free: private rooms with friends, solo games against bots, leagues and custom house rules. No download, it runs in your browser.";

/** Last time the public marketing and rules content changed on purpose. Bump when those pages change. */
export const CONTENT_UPDATED = "2026-12-04";

export interface PublicPage {
  path: string;
  /** Page title without the " | shithead.eu" suffix; null = the site default title. */
  title: string | null;
  /** Meta description, 140 to 160 characters (a test checks it). */
  description: string;
  /** One line for llms.txt. */
  summary: string;
  /** ISO date (YYYY-MM-DD) of the last meaningful change. */
  lastModified: string;
  changeFrequency: "weekly" | "monthly" | "yearly";
  priority: number;
}

/** Turn "19 November 2026" into "2026-11-19". Null when it is not in that shape. */
export function legalDateToIso(text: string): string | null {
  const m = /^(\d{1,2}) ([A-Za-z]+) (\d{4})$/.exec(text.trim());
  if (!m) return null;
  const months = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const month = months.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  return `${m[3]}-${String(month + 1).padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

const LEGAL_ISO = legalDateToIso(LEGAL_UPDATED) ?? CONTENT_UPDATED;

/** Every page that should be indexed and listed. Private, gated and low-value routes are not here. */
export const PUBLIC_PAGES: PublicPage[] = [
  {
    path: "/",
    title: null,
    description: HOME_DESCRIPTION,
    summary: "Home: what the game is, how a round plays and what the site offers.",
    lastModified: CONTENT_UPDATED,
    changeFrequency: "weekly",
    priority: 1,
  },
  {
    path: "/rules",
    title: "Shithead Card Game Rules: How to Play",
    description:
      "Shithead card game rules for 2 to 4 players: how to deal, play and win, what the special cards do, plus variants and house rules. Learn it in one read.",
    summary: "Shithead card game rules: a direct answer, rules at a glance, playing with 2, 3 or 4 players, then seven chapters from setup to a quick reference.",
    lastModified: CONTENT_UPDATED,
    changeFrequency: "monthly",
    priority: 0.9,
  },
  {
    path: "/practice",
    title: "Practice Shithead Against Bots",
    description:
      "Practice Shithead on your own against one to three bots. No sign-in, no download: pick a ruleset, learn the special cards and play a round in your browser.",
    summary: "Solo Shithead against one to three bots, no sign-in needed. Play Standard or add your own special cards.",
    lastModified: CONTENT_UPDATED,
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/variants",
    title: "Shithead Variants and House Rules",
    description:
      "Standard, Advanced and custom Shithead rules compared: what each card does, how many jokers, and house rules like Stealing you can switch on. Play free online.",
    summary: "Standard, Advanced and custom rule sets compared, every special card, and house rules like Stealing you can switch on.",
    lastModified: CONTENT_UPDATED,
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/leagues",
    title: "Shithead Leagues and Leaderboards",
    description:
      "Run a Shithead league with your crew: private or public leagues, a join code, points for every game and a leaderboard that settles who the shithead is.",
    summary: "Leagues and leaderboards: private or public, join by code, points per game.",
    lastModified: CONTENT_UPDATED,
    changeFrequency: "monthly",
    priority: 0.7,
  },
  {
    path: "/privacy",
    title: "Privacy",
    description:
      "What shithead.eu keeps about you, why we keep it, who else sees it, and how to have your data changed or deleted. Written from what the site actually does.",
    summary: "What data the site keeps, why, who processes it and how to delete it.",
    lastModified: LEGAL_ISO,
    changeFrequency: "yearly",
    priority: 0.3,
  },
  {
    path: "/terms",
    title: "Terms",
    description:
      "The house rules for shithead.eu: who can play, accounts, fair play, chat conduct, leagues, user content and limits of liability, written in plain language.",
    summary: "The terms of use: accounts, fair play, chat, leagues and liability.",
    lastModified: LEGAL_ISO,
    changeFrequency: "yearly",
    priority: 0.3,
  },
];

export function pageByPath(path: string): PublicPage {
  const page = PUBLIC_PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`Not a public page: ${path}`);
  return page;
}

export function absoluteUrl(path: string): string {
  return path === "/" ? SITE_URL : `${SITE_URL}${path}`;
}

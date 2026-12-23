import type { MetadataRoute } from "next";
import { SITE_URL } from "./site";

/** Routes crawlers should not fetch: private, gated, per-user, API or low value. Everything else is open. */
export const DISALLOWED_PATHS = [
  "/api/",
  "/account",
  "/auth/",
  "/ingest",
  "/join",
  "/leagues/", // a league page; the /leagues landing page stays open
  "/login",
  "/play",
  "/players/",
  "/room/",
  "/rulesets",
  "/styleguide",
  "/welcome",
] as const;

/** AI search and assistant crawlers we allow on the public pages, by their published user agent tokens. */
export const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
] as const;

export function robotsConfig(): MetadataRoute.Robots {
  const disallow = [...DISALLOWED_PATHS];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      // A named group replaces the `*` group for that crawler, so the disallow list is repeated.
      { userAgent: [...AI_CRAWLERS], allow: "/", disallow },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

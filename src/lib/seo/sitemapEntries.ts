import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, absoluteUrl } from "./site";

/** One sitemap entry per indexable public page, with its own last-modified date. */
export function sitemapEntries(): MetadataRoute.Sitemap {
  return PUBLIC_PAGES.map((page) => ({
    url: absoluteUrl(page.path),
    lastModified: new Date(`${page.lastModified}T00:00:00Z`),
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}

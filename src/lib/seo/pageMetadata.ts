import type { Metadata } from "next";
import { displayText, isCleanCopyAtBuild } from "@/lib/copy/clean";
import { SITE_NAME, pageByPath } from "./site";

/**
 * Metadata for a public page from the registry in `site.ts`: unique title and description, the canonical
 * URL, and matching Open Graph and Twitter text. Next replaces (not merges) a page's `openGraph` and
 * `twitter` objects, so each page restates them; the share image still comes from the file convention.
 * The home page (title null) keeps the layout's default title. A clean-copy build (Shedder) cleans the text.
 */
export function pageMetadata(path: string, opts: { robots?: Metadata["robots"] } = {}): Metadata {
  const page = pageByPath(path);
  const clean = isCleanCopyAtBuild();
  const title = page.title ? displayText(page.title, clean) : null;
  const description = displayText(page.description, clean);
  const shareTitle = title ? `${title} | ${SITE_NAME}` : undefined;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      url: path,
      siteName: displayText("Shithead", clean),
      ...(shareTitle ? { title: shareTitle } : {}),
      description,
    },
    twitter: {
      card: "summary_large_image",
      ...(shareTitle ? { title: shareTitle } : {}),
      description,
    },
    ...(opts.robots ? { robots: opts.robots } : {}),
  };
}

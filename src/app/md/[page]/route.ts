import { markdownFor } from "@/lib/seo/markdown";
import { MARKDOWN_PAGES, markdownSlug, pathFromSlug } from "@/lib/seo/negotiation";
import { absoluteUrl } from "@/lib/seo/site";

// The markdown rendering of a public page. Reached through rewrites (`/rules.md`, and `/rules` with
// `Accept: text/markdown`), never linked directly. No Supabase here: see the static test in seo.test.ts.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return MARKDOWN_PAGES.map((path) => ({ page: markdownSlug(path) }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  const path = pathFromSlug(page);
  const body = path ? markdownFor(path) : null;
  if (!path || body === null) return new Response("Not found", { status: 404 });
  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      Vary: "Accept",
      // The HTML page stays the canonical one; the markdown copy is not for the search index.
      Link: `<${absoluteUrl(path)}>; rel="canonical"`,
      "X-Robots-Tag": "noindex, follow",
    },
  });
}

// Pure helpers for serving the markdown rendering of a public page. No React, no Supabase: the proxy
// calls them before the session refresh, so a markdown request never touches the database.
import { PUBLIC_PAGES } from "./site";

interface AcceptEntry {
  type: string;
  q: number;
  index: number;
}

function parseAccept(header: string): AcceptEntry[] {
  return header
    .split(",")
    .map((raw, index) => {
      const [typePart, ...params] = raw.trim().split(";");
      const type = typePart.trim().toLowerCase();
      let q = 1;
      for (const param of params) {
        const m = /^\s*q\s*=\s*([0-9.]+)\s*$/i.exec(param);
        if (m) q = Math.min(1, Math.max(0, Number.parseFloat(m[1]) || 0));
      }
      return { type, q, index };
    })
    .filter((e) => e.type.includes("/"));
}

/**
 * True when an Accept header asks for markdown over HTML: `text/markdown` is listed with q above zero and
 * beats `text/html` by q-value (a tie goes to markdown only when both are named and markdown comes first).
 * Wildcards never select markdown: a star-slash-star or `text/*` is what browsers and plain curl send, and
 * they get HTML.
 */
export function wantsMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  const entries = parseAccept(accept);
  const md = entries.find((e) => e.type === "text/markdown");
  if (!md || md.q <= 0) return false;
  const html = entries.find((e) => e.type === "text/html");
  if (html) {
    if (md.q !== html.q) return md.q > html.q;
    return md.index < html.index;
  }
  const wildcard = Math.max(0, ...entries.filter((e) => e.type === "text/*" || e.type === "*/*").map((e) => e.q));
  return md.q > wildcard;
}

/** Pages that have a markdown rendering: every registry page. */
export const MARKDOWN_PAGES: string[] = PUBLIC_PAGES.map((p) => p.path);

/** The `.md` URL path of a page: "/" becomes "/index.md", "/rules" becomes "/rules.md". */
export function markdownUrlPath(path: string): string {
  return path === "/" ? "/index.md" : `${path}.md`;
}

/** The slug the internal `/md/[page]` route uses for a page path. */
export function markdownSlug(path: string): string {
  return path === "/" ? "index" : path.slice(1);
}

/** Back from a slug to a page path, or null when the slug is not a markdown page. */
export function pathFromSlug(slug: string): string | null {
  const path = slug === "index" ? "/" : `/${slug}`;
  return MARKDOWN_PAGES.includes(path) ? path : null;
}

/** Internal route that serves a page's markdown. */
export function markdownRoutePath(path: string): string {
  return `/md/${markdownSlug(path)}`;
}

/**
 * Where the proxy should rewrite a request, or null to carry on as usual. Only GET and HEAD for a page
 * that has a markdown version, and only when the Accept header prefers markdown.
 */
export function negotiatedRewrite(method: string, pathname: string, accept: string | null | undefined): string | null {
  if (method !== "GET" && method !== "HEAD") return null;
  if (!MARKDOWN_PAGES.includes(pathname)) return null;
  return wantsMarkdown(accept) ? markdownRoutePath(pathname) : null;
}

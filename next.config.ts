import type { NextConfig } from "next";
import { MARKDOWN_PAGES, markdownRoutePath, markdownUrlPath } from "./src/lib/seo/negotiation";
import { SECURITY_TXT_PATH } from "./src/lib/seo/securityTxt";

/**
 * Security headers (audit HDR-001). Applied to every route.
 *
 * CSP notes:
 * - script/style 'unsafe-inline': Next.js App Router hydration uses inline
 *   scripts and the app uses inline styles (Tailwind + the blessed multi-layer
 *   textShadow idiom). `/` and `/practice` are statically prerendered, so a
 *   per-request nonce isn't available — 'unsafe-inline' is the pragmatic choice.
 *   External-script injection is still blocked (no `dangerouslySetInnerHTML`
 *   anywhere — audit INJ-001), which is the main XSS vector.
 * - img-src https\: allows Klipy GIF thumbnails (arbitrary https CDN URLs today;
 *   tightening to the Klipy host is the separate VAL-001 card).
 * - connect-src *.supabase.co over https + wss: REST/auth + Realtime websocket.
 *   Wildcard host so this survives environments where NEXT_PUBLIC_SUPABASE_URL
 *   isn't set at build (e.g. Preview).
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

/**
 * Link headers on the public HTML pages (RFC 8288): where the sitemap and the plain-text index are, and,
 * for every page, its markdown rendering. Vary: Accept because the same URL can answer with markdown.
 */
function pageHeaders(path: string) {
  const link = [
    '</sitemap.xml>; rel="sitemap"',
    '</llms.txt>; rel="describedby"; type="text/plain"',
    `<${markdownUrlPath(path)}>; rel="alternate"; type="text/markdown"`,
  ].join(", ");
  return { source: path, headers: [{ key: "Link", value: link }, { key: "Vary", value: "Accept" }] };
}

const nextConfig: NextConfig = {
  // PostHog posts to trailing-slash paths (/e/, /flags/). The /ingest route handler
  // (src/app/ingest/[...path]/route.ts) needs the slash kept as sent, and without this option
  // Next answers those requests with a 308 redirect first. The option is site-wide, so the
  // redirect below gives every other path its slash-stripping back (same 308 as Next's own).
  skipTrailingSlashRedirect: true,
  async rewrites() {
    // `/rules.md` and friends serve the markdown route. beforeFiles so a .md URL never reaches a page.
    return {
      beforeFiles: MARKDOWN_PAGES.map((path) => ({ source: markdownUrlPath(path), destination: markdownRoutePath(path) })),
    };
  },
  async redirects() {
    return [
      { source: "/security.txt", destination: SECURITY_TXT_PATH, permanent: false },
      {
        // Same shape as Next's own slash-strip rule: non-empty segments only, so the captured path can
        // never start with a slash or hold an empty segment, and the destination always stays on this
        // origin (a path like //host would otherwise be a protocol-relative redirect).
        source: "/:path((?!ingest(?:/|$))(?:[^/]+/)*[^/]+)/",
        destination: "/:path",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }, ...MARKDOWN_PAGES.map(pageHeaders)];
  },
};

export default nextConfig;

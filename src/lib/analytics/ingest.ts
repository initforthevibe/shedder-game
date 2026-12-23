// Pure parts of the /ingest reverse proxy. The upstream request is built from scratch, so a
// browser's cookies (the Supabase session) and credentials can never reach PostHog, and only the
// few paths posthog-js uses in this app's configuration are forwarded.

import { clientAddress } from "@/lib/clientAddress";

const FORWARD = ["content-type", "content-encoding", "accept", "user-agent"] as const;

/**
 * The only request headers sent to PostHog: content-type, content-encoding, accept, user-agent,
 * and the client address as x-forwarded-for (first entry of x-forwarded-for, else x-real-ip).
 * Cookie, authorization, referer, origin and everything else are dropped.
 */
export function upstreamHeaders(incoming: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of FORWARD) {
    const value = incoming.get(name);
    if (value) out[name] = value;
  }
  const ip = clientAddress(incoming);
  if (ip) out["x-forwarded-for"] = ip;
  return out;
}

// The paths posthog-js 1.449.2 uses with this app's init options (derived from
// node_modules/posthog-js/dist/module.js): events go to /e/ (analyticsDefaultEndpoint) until the
// project's remote config loads, which moves them to /i/v0/e/ (`analytics.endpoint`, confirmed
// against the live config on 2026-11-14; without it every later event would be lost). Lazy
// extension bundles come from /static/<version>/<name>.js, and remote config from
// /array/<token>/config and /array/<token>/config.js. /flags/ is never called because
// advanced_disable_feature_flags is on; /s/ (replay), /i/v1/logs, /i/v1/metrics, /batch/ and
// /api/* are not used and are refused.
const EVENTS = /^\/(?:e|i\/v0\/e)\/?$/;
const STATIC = /^\/static\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)?\.js$/;
const CONFIG = /^\/array\/([A-Za-z0-9_]+)\/config(?:\.js)?$/;

/**
 * Where a request goes upstream, or null when it must be refused (answered 404 without calling
 * out). Allowed: POST /e/ and POST /i/v0/e/ on the ingestion host; GET /static/*.js and GET /array/<token>/config[.js]
 * (token pinned to the configured key) on the assets host. Path (trailing slash included) and
 * query are kept as sent. The host comes from the fixed config, never from the request. Any
 * percent-encoding, @, empty or dot segment is refused.
 */
export function ingestTarget(
  method: string,
  pathname: string,
  search: string,
  hosts: { ingest: string; assets: string },
  key: string,
): string | null {
  if (!pathname.startsWith("/ingest/")) return null;
  const rest = pathname.slice("/ingest".length); // starts with "/"
  if (/[%@\\]/.test(rest) || rest.includes("//")) return null;
  const segments = rest.split("/").slice(1);
  if (segments.some((s, i) => s === "." || s === ".." || (s === "" && i !== segments.length - 1))) return null;

  if (method === "POST" && EVENTS.test(rest)) return `${hosts.ingest}${rest}${search}`;
  if (method === "GET") {
    if (STATIC.test(rest)) return `${hosts.assets}${rest}${search}`;
    const config = CONFIG.exec(rest);
    if (config && config[1] === key) return `${hosts.assets}${rest}${search}`;
  }
  return null;
}

/**
 * The Location of an upstream redirect, made safe to hand to the browser. A target on the
 * configured PostHog hosts becomes the same-origin /ingest path (the browser then asks the proxy
 * again and the allow-list applies); anything else, including an unparsable value, gives null and
 * the header is left out. `base` is the upstream address that answered, for relative values.
 */
export function proxiedLocation(
  location: string | null,
  base: string,
  hosts: { ingest: string; assets: string },
): string | null {
  if (!location) return null;
  let url: URL;
  try {
    url = new URL(location, base);
  } catch {
    return null;
  }
  if (url.origin !== hosts.ingest && url.origin !== hosts.assets) return null;
  return `/ingest${url.pathname}${url.search}`;
}

/** Only JSON, JavaScript and plain text go back to the browser; anything else is opaque bytes. */
export function safeContentType(value: string | null): string {
  if (value && /^(?:application\/json|application\/javascript|text\/javascript|text\/plain)\s*(?:;|$)/i.test(value)) {
    return value;
  }
  return "application/octet-stream";
}

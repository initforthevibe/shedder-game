import { analyticsConfig, posthogHosts } from "@/lib/analytics/helpers";
import { clientAddress } from "@/lib/clientAddress";
import { ingestTarget, proxiedLocation, safeContentType, upstreamHeaders } from "@/lib/analytics/ingest";
import { type Bucket, takeToken } from "@/lib/analytics/ingestLimit";

// Same-origin reverse proxy for PostHog. It replaces a plain rewrite so the upstream request is
// built from scratch: the browser's cookies (the Supabase session) and credentials never leave
// this server, only the few paths posthog-js uses here are forwarded (see ingest.ts), and the
// upstream host comes from config, never from the request.

const MAX_BODY_BYTES = 2_000_000;
const UPSTREAM_TIMEOUT_MS = 10_000;

// Per-instance token buckets per client address (see ingestLimit.ts for why not the database).
const buckets = new Map<string, Bucket>();

async function proxy(request: Request): Promise<Response> {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const config = analyticsConfig({ key, host: process.env.NEXT_PUBLIC_POSTHOG_HOST });
  if (!config) return new Response(null, { status: 404 });

  const url = new URL(request.url);
  // Not params.path: the original pathname keeps the trailing slash PostHog posts to (/e/).
  const target = ingestTarget(request.method, url.pathname, url.search, posthogHosts(config.host), config.key);
  if (!target) return new Response(null, { status: 404 });

  // After the allow-list, so refused paths cost nothing; before the body is read and upstream is called.
  const address = clientAddress(request.headers);
  if (address) {
    const taken = takeToken(buckets, address, Date.now());
    if (!taken.ok) {
      return new Response(null, { status: 429, headers: { "retry-after": String(taken.retryAfterSeconds) } });
    }
  }

  let body: ArrayBuffer | undefined;
  if (request.method === "POST") {
    const declared = Number(request.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return new Response(null, { status: 413 });
    body = await request.arrayBuffer();
    if (body.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders(request.headers),
      body,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch {
    return new Response(null, { status: 502 });
  }

  // Only the status, the body and safe headers come back. No set-cookie, no encoding headers
  // (fetch has already decoded the body), and only JSON, JavaScript or text content types.
  const headers = new Headers({
    "content-type": safeContentType(upstream.headers.get("content-type")),
    "x-content-type-options": "nosniff",
  });
  const cacheControl = upstream.headers.get("cache-control");
  if (cacheControl) headers.set("cache-control", cacheControl);
  // A redirect's Location comes back only when it points at PostHog, rewritten to this proxy.
  const location = proxiedLocation(upstream.headers.get("location"), target, posthogHosts(config.host));
  if (location) headers.set("location", location);
  const noBody = upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
  return new Response(noBody ? null : await upstream.arrayBuffer(), { status: upstream.status, headers });
}

export { proxy as GET, proxy as POST };

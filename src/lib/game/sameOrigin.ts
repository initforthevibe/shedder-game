// Cross-site POST guard for the cookie-authenticated join routes. Pure: takes plain header values.
//
// The session cookie rides along on any request a browser makes, so a page on another site could
// POST to /api/rooms/join and seat the visitor (or probe room codes with their session). Browsers
// always send an Origin header on a cross-site POST, and Sec-Fetch-Site on every request from a
// modern browser, so:
//   - Origin present: it must match the request's own host (this also covers preview deployments
//     and localhost without listing them) or be one of the site origins below. "null" never passes.
//   - Origin absent: allowed only when Sec-Fetch-Site says same-origin or none (a browser
//     navigation the user made), or when neither header exists at all (curl, tests, server-to-
//     server: no browser, so no ambient cookie to ride on). Sec-Fetch-Site of same-site or
//     cross-site without an Origin is refused.

/** Production origins. The request's own host is always accepted too. */
export const SITE_ORIGINS = ["https://www.shithead.eu", "https://shithead.eu"];

export type OriginCheckInput = {
  origin: string | null;
  /** The Host header, or x-forwarded-host when a proxy sets it. */
  hosts: (string | null | undefined)[];
  secFetchSite: string | null;
};

function isLocalHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]";
}

export function isSameOriginRequest({ origin, hosts, secFetchSite }: OriginCheckInput): boolean {
  if (origin !== null) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      return false; // includes the literal "null"
    }
    if (url.origin === "null") return false;
    if (SITE_ORIGINS.includes(url.origin)) return true;
    // Plain http is only for local development.
    if (url.protocol === "http:" && !isLocalHostname(url.hostname)) return false;
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    return hosts.some((h) => !!h && h.toLowerCase() === url.host.toLowerCase());
  }
  if (secFetchSite === null) return true;
  return secFetchSite === "same-origin" || secFetchSite === "none";
}

/** Reads the headers of a Request and runs the check. */
export function requestIsSameOrigin(request: Request): boolean {
  return isSameOriginRequest({
    origin: request.headers.get("origin"),
    hosts: [request.headers.get("host"), request.headers.get("x-forwarded-host")],
    secFetchSite: request.headers.get("sec-fetch-site"),
  });
}

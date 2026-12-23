// Removes anything private from what PostHog is about to send: one-time sign-in tokens, names,
// emails, room and league ids. Pure: no PostHog, React or Next imports.

type Bag = Record<string, unknown>;

/** Fixed league routes; every other /leagues/<x> is a league id. */
const LEAGUE_ROUTES = new Set(["browse", "new", "join"]);

/** A path with ids masked and no query or hash: /room/<x> -> /room/:id, /leagues/<id> -> /leagues/:id. */
export function scrubPath(path: string): string {
  const clean = path.split(/[?#]/, 1)[0];
  const room = /^\/room\/[^/]+(.*)$/.exec(clean);
  if (room) return `/room/:id${room[1]}`;
  const league = /^\/leagues\/([^/]+)(.*)$/.exec(clean);
  if (league && !LEAGUE_ROUTES.has(league[1])) return `/leagues/:id${league[2]}`;
  return clean;
}

/**
 * Same-origin URL: origin plus the scrubbed path, no query, no hash. Another origin: that origin
 * only. Non-strings and empty strings pass through unchanged. Unparsable: null.
 */
export function scrubUrl(value: unknown, origin: string): unknown {
  if (typeof value !== "string" || value === "") return value;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.origin === "null") return null;
  if (url.origin === origin) return `${origin}${scrubPath(url.pathname)}`;
  return url.origin;
}

// An http(s) URL inside free text; trailing sentence punctuation is not part of it.
const URL_IN_TEXT_RE = /https?:\/\/[^\s"'<>]+/g;
const TRAILING_PUNCTUATION_RE = /[.,;:!?)\]}]+$/;
// A relative path with a query or hash in free text ("Failed to fetch /api/rooms?code=ABC"). It
// must start the text or follow whitespace, a quote or an opening bracket, so the tail of an
// absolute URL (already reduced) or a word such as "and/or?" is not touched.
const RELATIVE_PATH_RE = /(^|[\s"'(\[=])(\/[^\s"'<>?#]*)[?#][^\s"'<>]*/g;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/**
 * Free text such as an exception message: every URL is reduced like scrubUrl does (no query, no
 * hash, ids masked, other origins cut to the origin), then email addresses and uuids are masked.
 */
export function scrubText(text: string, origin: string): string {
  return text
    .replace(URL_IN_TEXT_RE, (match) => {
      const tail = TRAILING_PUNCTUATION_RE.exec(match)?.[0] ?? "";
      const scrubbed = scrubUrl(tail ? match.slice(0, -tail.length) : match, origin);
      return `${typeof scrubbed === "string" ? scrubbed : ":url"}${tail}`;
    })
    .replace(RELATIVE_PATH_RE, (match: string, lead: string, path: string) => {
      const tail = TRAILING_PUNCTUATION_RE.exec(match)?.[0] ?? "";
      return `${lead}${scrubPath(path)}${tail}`;
    })
    .replace(EMAIL_RE, ":email")
    .replace(UUID_RE, ":id");
}

// "$url" is what $session_entry_url and $initial_url reduce to once their prefix is stripped.
const URL_KEYS = new Set(["$current_url", "$referrer", "$url"]);
const PATH_KEYS = new Set(["$pathname", "$prev_pageview_pathname"]);

/** `$initial_current_url` and `$session_entry_pathname` scrub like their plain names. */
function baseKey(key: string): string {
  return key.replace(/^\$(?:initial_|session_entry_)/, "$");
}

/** The page title is static today; dropping it keeps a future dynamic title from leaking a name. */
const DROPPED_KEYS = ["title", "$title"];

function scrubBag(bag: Bag, origin: string): Bag {
  const out: Bag = { ...bag };
  for (const key of DROPPED_KEYS) delete out[key];
  for (const key of Object.keys(out)) {
    const base = baseKey(key);
    const value = out[key];
    if (URL_KEYS.has(base)) {
      // "$direct" is PostHog's marker for "no referrer", not a URL.
      if (value !== "$direct") out[key] = scrubUrl(value, origin);
    } else if (PATH_KEYS.has(base) && typeof value === "string") {
      out[key] = scrubPath(value);
    }
  }
  return out;
}

function scrubFrame(frame: unknown, origin: string): unknown {
  if (!frame || typeof frame !== "object") return frame;
  const out: Bag = { ...(frame as Bag) };
  for (const key of ["filename", "abs_path"]) {
    if (typeof out[key] === "string") out[key] = scrubUrl(out[key], origin);
  }
  return out;
}

function scrubExceptionItem(item: unknown, origin: string): unknown {
  if (!item || typeof item !== "object") return item;
  const out: Bag = { ...(item as Bag) };
  if (typeof out.value === "string") out.value = scrubText(out.value, origin);
  if (typeof out.type === "string") out.type = scrubText(out.type, origin);
  const trace = out.stacktrace;
  if (trace && typeof trace === "object" && Array.isArray((trace as Bag).frames)) {
    out.stacktrace = { ...(trace as Bag), frames: ((trace as Bag).frames as unknown[]).map((f) => scrubFrame(f, origin)) };
  }
  return out;
}

function scrubExceptions(props: Bag, origin: string): void {
  if (Array.isArray(props.$exception_list)) {
    props.$exception_list = props.$exception_list.map((item) => scrubExceptionItem(item, origin));
  }
  if (typeof props.$exception_message === "string") props.$exception_message = scrubText(props.$exception_message, origin);
  const values = props.$exception_values;
  if (typeof values === "string") props.$exception_values = scrubText(values, origin);
  else if (Array.isArray(values)) {
    props.$exception_values = values.map((v) => (typeof v === "string" ? scrubText(v, origin) : v));
  }
}

/** The page path an event happened on, before scrubbing, from $pathname or $current_url. */
function pagePath(props: Bag): string | null {
  if (typeof props.$pathname === "string") return props.$pathname;
  if (typeof props.$current_url === "string") {
    try {
      return new URL(props.$current_url).pathname;
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * posthog-js `before_send`: returns the event with every URL, path and exception message
 * scrubbed, or null to drop it. Pageviews and pageleaves on /auth/ pages are dropped outright.
 * The `token` property is never touched (PostHog rejects an event without it).
 */
export function scrubEvent<T extends { event: string; properties?: unknown; $set?: unknown; $set_once?: unknown }>(
  cr: T,
  origin: string,
): T | null {
  const props = (cr.properties ?? {}) as Bag;
  if (cr.event === "$pageview" || cr.event === "$pageleave") {
    const path = pagePath(props);
    if (path !== null) {
      const scrubbed = scrubPath(path);
      if (scrubbed === "/auth" || scrubbed.startsWith("/auth/")) return null;
    }
  }
  const next: Bag = { ...cr };
  next.properties = scrubBag(props, origin);
  if (cr.event === "$exception") scrubExceptions(next.properties as Bag, origin);
  if (cr.$set && typeof cr.$set === "object") next.$set = scrubBag(cr.$set as Bag, origin);
  if (cr.$set_once && typeof cr.$set_once === "object") next.$set_once = scrubBag(cr.$set_once as Bag, origin);
  return next as T;
}

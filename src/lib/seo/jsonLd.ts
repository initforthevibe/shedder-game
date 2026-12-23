// JSON-LD builders (schema.org). Typed loosely on purpose: a small, honest subset.
// Rules for this site: no HowTo, no FAQPage, no ratings or reviews, and only facts the product has.
import { CONTACT_EMAIL, HOME_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from "./site";

export type JsonLdNode = Record<string, unknown>;

/**
 * Serialise for a `<script type="application/ld+json">` body. `<` becomes < so that no value
 * (a title, a name) can close the script tag or open a comment; U+2028 and U+2029 are escaped too.
 */
export function serializeJsonLd(data: JsonLdNode | JsonLdNode[]): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}

const ORG_ID = `${SITE_URL}/#organization`;
const SITE_ID = `${SITE_URL}/#website`;
const APP_ID = `${SITE_URL}/#game`;

export function organizationNode(): JsonLdNode {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: { "@type": "ImageObject", url: absoluteUrl("/icon-512.png"), width: 512, height: 512 },
    email: CONTACT_EMAIL,
  };
}

export function webSiteNode(): JsonLdNode {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: SITE_NAME,
    alternateName: "Shithead",
    url: SITE_URL,
    description: HOME_DESCRIPTION,
    inLanguage: "en",
    publisher: { "@id": ORG_ID },
  };
}

/**
 * The game itself. Only what is true: free, runs in the browser, 2 to 4 players (`MAX_PLAYERS`),
 * online multiplayer and solo against bots. No aggregateRating, no review.
 */
export function gameNode(): JsonLdNode {
  return {
    "@type": ["WebApplication", "VideoGame"],
    "@id": APP_ID,
    name: "Shithead",
    url: SITE_URL,
    description: HOME_DESCRIPTION,
    applicationCategory: "GameApplication",
    genre: "Card game",
    operatingSystem: "Any (runs in a web browser)",
    browserRequirements: "Requires a modern web browser with JavaScript",
    inLanguage: "en",
    playMode: ["https://schema.org/MultiPlayer", "https://schema.org/SinglePlayer"],
    numberOfPlayers: { "@type": "QuantitativeValue", minValue: 2, maxValue: 4 },
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR", availability: "https://schema.org/InStock" },
    publisher: { "@id": ORG_ID },
    isPartOf: { "@id": SITE_ID },
  };
}

/** Site-wide graph: organisation, website and the game. Rendered once in the root layout. */
export function siteGraph(): JsonLdNode {
  return { "@context": "https://schema.org", "@graph": [organizationNode(), webSiteNode(), gameNode()] };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbNode(crumbs: Crumb[]): JsonLdNode {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absoluteUrl(c.path),
    })),
  };
}

/** A content page that is about the game: the rules. dateModified is the last deliberate content change. */
export function webPageGraph(opts: {
  path: string;
  name: string;
  description: string;
  dateModified: string;
  crumbs: Crumb[];
}): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${absoluteUrl(opts.path)}#webpage`,
        url: absoluteUrl(opts.path),
        name: opts.name,
        description: opts.description,
        inLanguage: "en",
        dateModified: opts.dateModified,
        isPartOf: { "@id": SITE_ID },
        about: { "@id": APP_ID },
        breadcrumb: breadcrumbNode(opts.crumbs),
      },
    ],
  };
}

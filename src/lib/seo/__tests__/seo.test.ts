import { describe, expect, it } from "vitest";
import { LEGAL_UPDATED } from "../../../../content/legal";
import { llmsFullTxt, llmsTxt } from "../llmsText";
import { breadcrumbNode, gameNode, serializeJsonLd, siteGraph, webPageGraph } from "../jsonLd";
import { AI_CRAWLERS, DISALLOWED_PATHS, robotsConfig } from "../robotsRules";
import { PUBLIC_PAGES, SITE_URL, legalDateToIso } from "../site";
import { sitemapEntries } from "../sitemapEntries";

describe("public page registry", () => {
  it("has unique paths and 140 to 160 character descriptions", () => {
    expect(new Set(PUBLIC_PAGES.map((p) => p.path)).size).toBe(PUBLIC_PAGES.length);
    for (const p of PUBLIC_PAGES) {
      expect(p.description.length, p.path).toBeGreaterThanOrEqual(140);
      expect(p.description.length, p.path).toBeLessThanOrEqual(160);
    }
  });

  it("gives every page its own description and title", () => {
    expect(new Set(PUBLIC_PAGES.map((p) => p.description)).size).toBe(PUBLIC_PAGES.length);
    const titles = PUBLIC_PAGES.map((p) => p.title).filter(Boolean);
    expect(new Set(titles).size).toBe(titles.length);
    for (const t of titles) expect(`${t} | shithead.eu`.length).toBeLessThanOrEqual(62);
  });

  it("never lists a private or gated route", () => {
    for (const p of PUBLIC_PAGES) {
      for (const d of DISALLOWED_PATHS) {
        const blocked = d.endsWith("/") ? p.path.startsWith(d) : p.path === d || p.path.startsWith(`${d}/`);
        expect(blocked, `${p.path} vs ${d}`).toBe(false);
      }
    }
  });

  it("parses the legal date", () => {
    expect(legalDateToIso("19 November 2026")).toBe("2026-11-19");
    expect(legalDateToIso("garbage")).toBeNull();
  });
});

describe("sitemap", () => {
  const entries = sitemapEntries();
  it("lists every public page once with an absolute URL and a valid date", () => {
    expect(entries.map((e) => e.url)).toEqual(
      PUBLIC_PAGES.map((p) => (p.path === "/" ? SITE_URL : `${SITE_URL}${p.path}`)),
    );
    for (const e of entries) expect(Number.isNaN((e.lastModified as Date).getTime())).toBe(false);
  });
  it("dates the legal pages from LEGAL_UPDATED", () => {
    const iso = legalDateToIso(LEGAL_UPDATED)!;
    for (const path of ["/privacy", "/terms"]) {
      const e = entries.find((x) => x.url.endsWith(path))!;
      expect((e.lastModified as Date).toISOString().slice(0, 10)).toBe(iso);
    }
  });
});

describe("robots", () => {
  const cfg = robotsConfig();
  const rules = Array.isArray(cfg.rules) ? cfg.rules : [cfg.rules!];
  it("points at the sitemap", () => {
    expect(cfg.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
  it("names every AI crawler, allowed, with the same disallow list as everyone", () => {
    const ai = rules.find((r) => Array.isArray(r.userAgent))!;
    expect(ai.userAgent).toEqual([...AI_CRAWLERS]);
    expect(ai.allow).toBe("/");
    const star = rules.find((r) => r.userAgent === "*")!;
    expect(ai.disallow).toEqual(star.disallow);
  });
  it("blocks the private routes", () => {
    for (const p of ["/api/", "/account", "/room/", "/play", "/auth/", "/welcome", "/styleguide", "/ingest"]) {
      expect(DISALLOWED_PATHS).toContain(p);
    }
  });
});

describe("JSON-LD", () => {
  it("escapes angle brackets and line separators so nothing can close the script tag", () => {
    const out = serializeJsonLd({ name: "</script><script>alert(1)</script> x" });
    expect(out).not.toContain("<");
    expect(out).not.toContain(" ");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script> x");
  });

  it("builds a site graph of Organization, WebSite and the game, and it round-trips", () => {
    const parsed = JSON.parse(serializeJsonLd(siteGraph()));
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@graph"].map((n: { "@type": unknown }) => n["@type"])).toEqual([
      "Organization",
      "WebSite",
      ["WebApplication", "VideoGame"],
    ]);
  });

  it("states only true facts about the game and no rating, review or HowTo/FAQ", () => {
    const g = gameNode() as Record<string, unknown>;
    expect(g.numberOfPlayers).toMatchObject({ minValue: 2, maxValue: 4 });
    expect(g.isAccessibleForFree).toBe(true);
    expect(g.offers).toMatchObject({ price: "0" });
    expect(g.inLanguage).toBe("en");
    const all = serializeJsonLd(siteGraph()) + serializeJsonLd(webPageGraph({ path: "/rules", name: "R", description: "d", dateModified: "2026-11-19", crumbs: [] }));
    expect(all).not.toMatch(/aggregateRating|"review"|HowTo|FAQPage/);
  });

  it("numbers breadcrumb positions from 1 with absolute URLs", () => {
    const b = breadcrumbNode([
      { name: "Home", path: "/" },
      { name: "Rules", path: "/rules" },
    ]) as { itemListElement: { position: number; item: string }[] };
    expect(b.itemListElement.map((i) => i.position)).toEqual([1, 2]);
    expect(b.itemListElement[1].item).toBe(`${SITE_URL}/rules`);
  });
});

describe("llms.txt", () => {
  it("is H1, blockquote summary, then link sections covering every public page", () => {
    const txt = llmsTxt();
    const lines = txt.split("\n");
    expect(lines[0]).toBe("# shithead.eu");
    expect(lines[2].startsWith("> ")).toBe(true);
    for (const p of PUBLIC_PAGES) expect(txt).toContain(`(${p.path === "/" ? SITE_URL : SITE_URL + p.path})`);
    expect(txt).toContain(`${SITE_URL}/llms-full.txt`);
  });
  it("llms-full carries the rules text", () => {
    const full = llmsFullTxt();
    expect(full).toContain("## Short answers");
    expect(full).toContain("### Reset (2, Core)");
    expect(full).toContain("## House rules");
  });
});

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { STEALING_RULE } from "../../../../content/rules";
import { NAMES_LINE } from "../../../../content/rulesGlance";
import { llmsTxt } from "../llmsText";
import { markdownFor } from "../markdown";
import {
  MARKDOWN_PAGES,
  markdownRoutePath,
  markdownUrlPath,
  negotiatedRewrite,
  pathFromSlug,
  wantsMarkdown,
} from "../negotiation";
import { securityTxt } from "../securityTxt";
import { PUBLIC_PAGES, SITE_URL, absoluteUrl } from "../site";

describe("markdownFor", () => {
  it("has a rendering for every registry page and none for others", () => {
    expect(MARKDOWN_PAGES).toEqual(PUBLIC_PAGES.map((p) => p.path));
    for (const p of PUBLIC_PAGES) expect(markdownFor(p.path), p.path).not.toBeNull();
    expect(markdownFor("/account")).toBeNull();
  });

  it("starts with the page title as H1 and carries the canonical URL, date and description", () => {
    for (const p of PUBLIC_PAGES) {
      const md = markdownFor(p.path)!;
      expect(md.split("\n")[0], p.path).toBe(`# ${p.title ?? "Play Shithead Online"}`);
      expect(md, p.path).toContain(`Canonical URL: ${absoluteUrl(p.path)}`);
      expect(md, p.path).toContain(`Last modified: ${p.lastModified}`);
      expect(md, p.path).toContain(`> ${p.description}`);
    }
  });

  it("uses absolute links only", () => {
    for (const p of PUBLIC_PAGES) {
      const links = [...markdownFor(p.path)!.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]);
      for (const url of links) expect(url, `${p.path}: ${url}`).toMatch(/^https?:\/\//);
    }
  });

  it("renders tables as markdown tables", () => {
    const rules = markdownFor("/rules")!;
    expect(rules).toContain("| Card | Name | Effect | Plays on |");
    expect(rules).toContain("| --- | --- | --- | --- |");
    const variants = markdownFor("/variants")!;
    expect(variants).toContain("| Setting | Standard | Advanced |");
    expect(variants).toContain("| Power | What it does | Standard | Advanced |");
  });

  it("lists Stealing as a house rule and no longer compares four-of-a-kind steal per preset", () => {
    const variants = markdownFor("/variants")!;
    expect(variants).toContain("Stealing");
    expect(variants).toContain(STEALING_RULE.body);
    expect(variants).not.toContain("Four-of-a-kind steal");
    expect(variants).toContain("load Advanced from the marketplace");
    expect(variants.indexOf("Stealing:")).toBeLessThan(variants.indexOf("Slap the pile"));
  });

  it("rules markdown carries the glance, player-count and related sections from the shared content", () => {
    const rules = markdownFor("/rules")!;
    expect(rules).toContain("## What is Shithead and how do you win?");
    expect(rules).toContain("## Shithead rules at a glance");
    expect(rules).toContain("## Shithead with 2, 3 or 4 players");
    expect(rules).toContain("| Players | Cards dealt |");
    expect(rules).toContain("## Related");
    expect(rules).toContain("## Quick reference");
    expect(rules).toContain(NAMES_LINE);
  });

  it("the homepage markdown names none of the premium characters", () => {
    const home = markdownFor("/")!;
    for (const name of ["Card Shark", "The Reaper", "Lord Shithead", "Golden Goose"]) expect(home).not.toContain(name);
  });

  it("carries the content of the source pages", () => {
    expect(markdownFor("/rules")).toContain("### Reset (2, Core)");
    expect(markdownFor("/variants")).toContain("## Common questions");
    expect(markdownFor("/privacy")).toContain("## Who we are");
    expect(markdownFor("/terms")).toContain("## Fair play");
    expect(markdownFor("/")).toContain("## Game modes");
  });

  it("never breaks a table row across lines", () => {
    for (const p of PUBLIC_PAGES) {
      for (const line of markdownFor(p.path)!.split("\n")) {
        if (line.startsWith("| ")) expect(line.endsWith(" |"), `${p.path}: ${line}`).toBe(true);
      }
    }
  });
});

describe("wantsMarkdown", () => {
  it("is true when markdown is asked for and html is not", () => {
    expect(wantsMarkdown("text/markdown")).toBe(true);
    expect(wantsMarkdown("text/markdown, text/plain;q=0.5")).toBe(true);
    expect(wantsMarkdown("Text/Markdown")).toBe(true);
  });
  it("prefers by q-value against text/html", () => {
    expect(wantsMarkdown("text/markdown, text/html;q=0.5")).toBe(true);
    expect(wantsMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
    expect(wantsMarkdown("text/html;q=0.4, text/markdown;q=0.9")).toBe(true);
    expect(wantsMarkdown("text/markdown;q=0.5, text/html;q=0.9")).toBe(false);
  });
  it("breaks an exact tie by order", () => {
    expect(wantsMarkdown("text/markdown, text/html")).toBe(true);
    expect(wantsMarkdown("text/html, text/markdown")).toBe(false);
  });
  it("treats wildcards as html: star and text/star are not markdown", () => {
    expect(wantsMarkdown("*/*")).toBe(false);
    expect(wantsMarkdown("text/*")).toBe(false);
    expect(wantsMarkdown("text/markdown, */*")).toBe(false);
    expect(wantsMarkdown("text/markdown, */*;q=0.1")).toBe(true);
  });
  it("is false for browsers, empty and zero-q headers", () => {
    expect(wantsMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,*/*;q=0.8")).toBe(false);
    expect(wantsMarkdown("")).toBe(false);
    expect(wantsMarkdown(null)).toBe(false);
    expect(wantsMarkdown(undefined)).toBe(false);
    expect(wantsMarkdown("text/markdown;q=0")).toBe(false);
    expect(wantsMarkdown("application/json")).toBe(false);
  });
});

describe("negotiatedRewrite", () => {
  it("rewrites a public page for GET and HEAD when markdown is preferred", () => {
    expect(negotiatedRewrite("GET", "/rules", "text/markdown")).toBe("/md/rules");
    expect(negotiatedRewrite("HEAD", "/", "text/markdown")).toBe("/md/index");
  });
  it("leaves everything else alone", () => {
    expect(negotiatedRewrite("GET", "/rules", "*/*")).toBeNull();
    expect(negotiatedRewrite("GET", "/rules", "text/html")).toBeNull();
    expect(negotiatedRewrite("POST", "/rules", "text/markdown")).toBeNull();
    expect(negotiatedRewrite("GET", "/account", "text/markdown")).toBeNull();
    expect(negotiatedRewrite("GET", "/play", "text/markdown")).toBeNull();
  });
});

describe("markdown paths", () => {
  it("maps pages to .md URLs, routes and back", () => {
    expect(markdownUrlPath("/")).toBe("/index.md");
    expect(markdownUrlPath("/rules")).toBe("/rules.md");
    expect(markdownRoutePath("/")).toBe("/md/index");
    for (const path of MARKDOWN_PAGES) expect(pathFromSlug(markdownRoutePath(path).slice("/md/".length))).toBe(path);
    expect(pathFromSlug("nope")).toBeNull();
  });
});

describe("llms.txt markdown links", () => {
  it("lists the .md URL of every public page", () => {
    const txt = llmsTxt();
    for (const p of PUBLIC_PAGES) expect(txt, p.path).toContain(`${SITE_URL}${markdownUrlPath(p.path)}`);
  });
});

describe("security.txt", () => {
  const txt = securityTxt(new Date("2026-11-20T10:00:00.000Z"));
  it("has the contact, a one-year expiry, language and canonical", () => {
    expect(txt).toContain("Contact: mailto:contact@shithead.eu");
    expect(txt).toContain("Expires: 2027-11-20T10:00:00.000Z");
    expect(txt).toContain("Preferred-Languages: en");
    expect(txt).toContain(`Canonical: ${SITE_URL}/.well-known/security.txt`);
  });
});

describe("markdown route stays off Supabase", () => {
  const root = path.resolve(__dirname, "../../../..");
  const resolveImport = (from: string, spec: string): string | null => {
    let base: string;
    if (spec.startsWith("@/")) base = path.join(root, "src", spec.slice(2));
    else if (spec.startsWith(".")) base = path.resolve(path.dirname(from), spec);
    else return null;
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
      if (existsSync(candidate) && /\.tsx?$/.test(candidate)) return candidate;
    }
    return null;
  };
  function crawl(entry: string): Set<string> {
    const seen = new Set<string>();
    const queue = [entry];
    while (queue.length) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      const source = readFileSync(file, "utf8");
      for (const m of source.matchAll(/(?:from|import)\s*\(?\s*["']([^"']+)["']/g)) {
        const next = resolveImport(file, m[1]);
        if (next) queue.push(next);
        else expect(m[1], `${file} imports ${m[1]}`).not.toMatch(/supabase/i);
      }
    }
    return seen;
  }

  it("imports no Supabase module, directly or through what it imports", () => {
    for (const entry of [
      path.join(root, "src/app/md/[page]/route.ts"),
      path.join(root, "src/lib/seo/negotiation.ts"),
    ]) {
      const files = crawl(entry);
      for (const f of files) expect(f, `${entry} reaches ${f}`).not.toMatch(/supabase/i);
    }
  });

  it("is reached by the proxy before the session refresh, and the matcher skips .md and /md", () => {
    const proxy = readFileSync(path.join(root, "src/proxy.ts"), "utf8");
    expect(proxy.indexOf("negotiatedRewrite")).toBeLessThan(proxy.indexOf("updateSession(request)"));
    expect(proxy).toContain(".*\\\\.md$");
    expect(proxy).toContain("md(?:/|$)");
    expect(proxy).toContain("security\\\\.txt$");
  });
});

describe("/rules house rules (DEV-1003)", () => {
  it("lists Stealing first under a House rules heading in the rules markdown", () => {
    const md = markdownFor("/rules")!;
    const lines = md.split("\n");
    const at = lines.indexOf("## House rules");
    expect(at).toBeGreaterThan(-1);
    expect(md).not.toContain("Prison rules (optional house rules)");
    expect(lines[at + 2]).toBe(`- ${STEALING_RULE.title}: ${STEALING_RULE.body}`);
  });

  it("renders Stealing first, as an online toggle, in the /rules HTML chapter", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/rules/PrisonRulesChapter.tsx"), "utf8");
    expect(src).toContain("STEALING_RULE");
    expect(src).toMatch(/\[\s*\{\s*\.\.\.STEALING_RULE,\s*digital:\s*true\s*\},\s*\.\.\.PRISON_RULES\s*\]/);
  });
});

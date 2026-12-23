import { describe, expect, it } from "vitest";
import { isSameOriginRequest, requestIsSameOrigin } from "../sameOrigin";

const check = (origin: string | null, host: string | null, secFetchSite: string | null = null, fwd?: string) =>
  isSameOriginRequest({ origin, hosts: [host, fwd], secFetchSite });

describe("isSameOriginRequest", () => {
  it("accepts the production origins", () => {
    expect(check("https://www.shithead.eu", "www.shithead.eu")).toBe(true);
    expect(check("https://shithead.eu", "www.shithead.eu")).toBe(true);
  });

  it("accepts an origin that matches the request host (previews)", () => {
    expect(check("https://shithead-abc123-team.vercel.app", "shithead-abc123-team.vercel.app")).toBe(true);
    expect(check("https://shithead-abc123-team.vercel.app", "internal", "same-origin", "shithead-abc123-team.vercel.app")).toBe(true);
  });

  it("accepts localhost over http, with its port", () => {
    expect(check("http://localhost:3000", "localhost:3000")).toBe(true);
  });

  it("refuses a foreign origin", () => {
    expect(check("https://evil.example", "www.shithead.eu")).toBe(false);
    expect(check("https://www.shithead.eu.evil.example", "www.shithead.eu")).toBe(false);
    expect(check("http://www.shithead.eu", "www.shithead.eu")).toBe(false);
  });

  it("refuses the null origin, garbage and other schemes", () => {
    expect(check("null", "www.shithead.eu")).toBe(false);
    expect(check("not a url", "www.shithead.eu")).toBe(false);
    expect(check("file://www.shithead.eu", "www.shithead.eu")).toBe(false);
  });

  it("refuses a matching port-less host on a different port", () => {
    expect(check("http://localhost:4000", "localhost:3000")).toBe(false);
  });

  it("without an Origin: same-origin and none pass, cross-site and same-site do not", () => {
    expect(check(null, "www.shithead.eu", "same-origin")).toBe(true);
    expect(check(null, "www.shithead.eu", "none")).toBe(true);
    expect(check(null, "www.shithead.eu", "cross-site")).toBe(false);
    expect(check(null, "www.shithead.eu", "same-site")).toBe(false);
  });

  it("without Origin or Sec-Fetch-Site (no browser) passes", () => {
    expect(check(null, "www.shithead.eu", null)).toBe(true);
  });
});

describe("requestIsSameOrigin", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://www.shithead.eu/api/rooms/join", { method: "POST", headers });

  it("reads origin, host and sec-fetch-site from the request", () => {
    expect(requestIsSameOrigin(req({ origin: "https://www.shithead.eu", host: "www.shithead.eu" }))).toBe(true);
    expect(requestIsSameOrigin(req({ origin: "https://evil.example", host: "www.shithead.eu" }))).toBe(false);
    expect(requestIsSameOrigin(req({ "sec-fetch-site": "cross-site" }))).toBe(false);
  });
});

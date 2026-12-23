import { describe, expect, it } from "vitest";
import { scrubEvent, scrubPath, scrubText, scrubUrl } from "../scrub";

const ORIGIN = "https://www.shithead.eu";
type EV = { event: string; properties?: unknown; $set?: unknown; $set_once?: unknown };
const UUID = "3f2b8c1e-9a4d-4e57-8b21-0c6d5a7e9f10";

describe("scrubPath", () => {
  it("masks room and league ids", () => {
    expect(scrubPath(`/room/${UUID}`)).toBe("/room/:id");
    expect(scrubPath("/room/ABC123")).toBe("/room/:id");
    expect(scrubPath(`/leagues/${UUID}`)).toBe("/leagues/:id");
  });
  it("keeps the fixed league routes and everything else", () => {
    expect(scrubPath("/leagues/browse")).toBe("/leagues/browse");
    expect(scrubPath("/leagues/join?code=abc123abc123")).toBe("/leagues/join");
    expect(scrubPath("/leagues/new")).toBe("/leagues/new");
    expect(scrubPath("/leagues")).toBe("/leagues");
    expect(scrubPath("/practice")).toBe("/practice");
    expect(scrubPath("/")).toBe("/");
  });
  it("never lets a query or hash through", () => {
    expect(scrubPath("/welcome?next=%2Froom%2Fabc")).toBe("/welcome");
    expect(scrubPath("/join#x")).toBe("/join");
  });
});

describe("scrubUrl", () => {
  it("keeps only origin and scrubbed path for same-origin URLs", () => {
    expect(scrubUrl(`${ORIGIN}/auth/confirm?token_hash=x&type=email&next=%2Froom%2F${UUID}`, ORIGIN)).toBe(
      `${ORIGIN}/auth/confirm`,
    );
    expect(scrubUrl(`${ORIGIN}/join?sent=1&name=A&email=a@b.c`, ORIGIN)).toBe(`${ORIGIN}/join`);
    expect(scrubUrl(`${ORIGIN}/room/${UUID}`, ORIGIN)).toBe(`${ORIGIN}/room/:id`);
    expect(scrubUrl(`${ORIGIN}/welcome?next=%2Froom%2F${UUID}&joined=1`, ORIGIN)).toBe(`${ORIGIN}/welcome`);
    expect(scrubUrl(`${ORIGIN}/leagues/browse`, ORIGIN)).toBe(`${ORIGIN}/leagues/browse`);
    expect(scrubUrl(`${ORIGIN}/leagues/new`, ORIGIN)).toBe(`${ORIGIN}/leagues/new`);
    expect(scrubUrl(`${ORIGIN}/leagues/${UUID}#top`, ORIGIN)).toBe(`${ORIGIN}/leagues/:id`);
  });
  it("reduces another origin to the origin alone", () => {
    expect(scrubUrl("https://mail.google.com/mail/u/0/#inbox/abc?x=1", ORIGIN)).toBe("https://mail.google.com");
  });
  it("passes non-strings and empty strings through", () => {
    expect(scrubUrl(undefined, ORIGIN)).toBeUndefined();
    expect(scrubUrl(5, ORIGIN)).toBe(5);
    expect(scrubUrl("", ORIGIN)).toBe("");
  });
  it("returns null for an unparsable value", () => {
    expect(scrubUrl("not a url", ORIGIN)).toBeNull();
  });
});

describe("scrubText", () => {
  it("masks uuids and email addresses", () => {
    expect(scrubText(`room ${UUID} failed for pascal@example.com`, ORIGIN)).toBe("room :id failed for :email");
  });
  it("leaves other text alone", () => {
    expect(scrubText("Cannot read properties of undefined", ORIGIN)).toBe("Cannot read properties of undefined");
  });
  it("scrubs a same-origin URL inside text: no query, no name, no email", () => {
    const out = scrubText(`Failed to fetch ${ORIGIN}/join?name=A&email=a@b.c`, ORIGIN);
    expect(out).toBe(`Failed to fetch ${ORIGIN}/join`);
    expect(out).not.toMatch(/name=|a@b\.c|\?/);
  });
  it("masks ids in a URL path and keeps trailing punctuation", () => {
    expect(scrubText(`bad (${ORIGIN}/room/${UUID}?x=1).`, ORIGIN)).toBe(`bad (${ORIGIN}/room/:id).`);
  });
  it("drops the query and hash of a relative path in text", () => {
    expect(scrubText("Failed to fetch /api/rooms?code=ABC123", ORIGIN)).toBe("Failed to fetch /api/rooms");
    expect(scrubText(`bad "/room/${UUID}/x?name=Bob#top".`, ORIGIN)).toBe(`bad "/room/:id/x".`);
    expect(scrubText("(see /join?email=a_b)", ORIGIN)).toBe("(see /join)");
    expect(scrubText("/login?next=%2Fplay failed", ORIGIN)).toBe("/login failed");
  });
  it("leaves relative paths without a query and words with a slash alone", () => {
    expect(scrubText("GET /api/rooms failed", ORIGIN)).toBe("GET /api/rooms failed");
    expect(scrubText("and/or?", ORIGIN)).toBe("and/or?");
  });
  it("reduces a cross-origin URL in text to its origin", () => {
    expect(scrubText("GET https://api.example.com/v1/users/42?token=abc failed", ORIGIN)).toBe(
      "GET https://api.example.com failed",
    );
  });
});

describe("scrubEvent", () => {
  const base = (props: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    ({ uuid: "u", event: "$pageview", properties: props, ...extra }) as EV;

  it("scrubs url and path properties, including initial_ ones and $set_once", () => {
    const out = scrubEvent(
      base(
        {
          token: "phc_x",
          $current_url: `${ORIGIN}/room/${UUID}?x=1`,
          $pathname: `/room/${UUID}`,
          $referrer: `${ORIGIN}/auth/confirm?token_hash=abc`,
          $prev_pageview_pathname: `/leagues/${UUID}`,
          $initial_current_url: `${ORIGIN}/join?email=a@b.c`,
          $initial_referrer: "https://t.co/abc?x=1",
          $initial_pathname: "/join",
          distinct_id: "$posthog_cookieless",
        },
        { $set_once: { $initial_current_url: `${ORIGIN}/join?name=A`, $initial_referrer: "$direct" } },
      ),
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown>; $set_once: Record<string, unknown> };
    expect(out.properties).toMatchObject({
      token: "phc_x",
      $current_url: `${ORIGIN}/room/:id`,
      $pathname: "/room/:id",
      $referrer: `${ORIGIN}/auth/confirm`,
      $prev_pageview_pathname: "/leagues/:id",
      $initial_current_url: `${ORIGIN}/join`,
      $initial_referrer: "https://t.co",
      $initial_pathname: "/join",
    });
    expect(out.$set_once.$initial_current_url).toBe(`${ORIGIN}/join`);
    expect(out.$set_once.$initial_referrer).toBe("$direct");
  });

  it("drops pageview and pageleave on /auth/ pages", () => {
    const url = `${ORIGIN}/auth/confirm?token_hash=abc`;
    expect(scrubEvent(base({ $current_url: url, $pathname: "/auth/confirm" }), ORIGIN)).toBeNull();
    expect(
      scrubEvent({ uuid: "u", event: "$pageleave", properties: { $current_url: url } } as EV, ORIGIN),
    ).toBeNull();
  });
  it("keeps other events on /auth/ pages, scrubbed", () => {
    const out = scrubEvent(
      { uuid: "u", event: "welcome_finished", properties: { $current_url: `${ORIGIN}/auth/confirm?token_hash=abc` } } as EV,
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown> };
    expect(out.properties.$current_url).toBe(`${ORIGIN}/auth/confirm`);
  });

  it("scrubs exception messages", () => {
    const out = scrubEvent(
      {
        uuid: "u",
        event: "$exception",
        properties: {
          $current_url: `${ORIGIN}/room/${UUID}`,
          $exception_list: [{ type: "Error", value: `bad room ${UUID} for a@b.co` }],
          $exception_message: `bad room ${UUID}`,
          $exception_values: [`x ${UUID}`],
        },
      } as EV,
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown> };
    expect(out.properties.$exception_list).toEqual([{ type: "Error", value: "bad room :id for :email" }]);
    expect(out.properties.$exception_message).toBe("bad room :id");
    expect(out.properties.$exception_values).toEqual(["x :id"]);
  });

  it("scrubs stack frame filenames and abs_paths", () => {
    const out = scrubEvent(
      {
        uuid: "u",
        event: "$exception",
        properties: {
          $exception_list: [
            {
              type: "Error",
              value: "x",
              stacktrace: {
                type: "raw",
                frames: [
                  { filename: `${ORIGIN}/auth/confirm?token_hash=abc`, abs_path: `${ORIGIN}/room/${UUID}?x=1`, lineno: 1 },
                  { filename: "https://cdn.example.com/lib.js?v=3" },
                  { function: "noFile" },
                ],
              },
            },
          ],
        },
      } as EV,
      ORIGIN,
    ) as unknown as { properties: { $exception_list: { stacktrace: { frames: Record<string, unknown>[] } }[] } };
    const frames = out.properties.$exception_list[0].stacktrace.frames;
    expect(frames[0]).toMatchObject({ filename: `${ORIGIN}/auth/confirm`, abs_path: `${ORIGIN}/room/:id`, lineno: 1 });
    expect(frames[1].filename).toBe("https://cdn.example.com");
    expect(frames[2]).toEqual({ function: "noFile" });
  });

  it("scrubs URLs, ids and emails in exception type and text", () => {
    const out = scrubEvent(
      {
        uuid: "u",
        event: "$exception",
        properties: {
          $exception_list: [{ type: "FetchError a@b.co", value: `Failed to fetch ${ORIGIN}/join?name=A&email=a@b.c` }],
          $exception_message: `Failed to fetch ${ORIGIN}/auth/confirm?token_hash=abc`,
        },
      } as EV,
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown> };
    expect(out.properties.$exception_list).toEqual([{ type: "FetchError :email", value: `Failed to fetch ${ORIGIN}/join` }]);
    expect(out.properties.$exception_message).toBe(`Failed to fetch ${ORIGIN}/auth/confirm`);
  });

  it("scrubs $session_entry_url and $url-style keys as URLs", () => {
    const out = scrubEvent(
      {
        uuid: "u",
        event: "$pageview",
        properties: {
          $session_entry_url: `${ORIGIN}/join?email=a@b.c`,
          $session_entry_pathname: `/room/${UUID}`,
          $session_entry_referrer: "https://t.co/x?y=1",
          $initial_url: `${ORIGIN}/welcome?next=1`,
        },
      } as EV,
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown> };
    expect(out.properties).toMatchObject({
      $session_entry_url: `${ORIGIN}/join`,
      $session_entry_pathname: "/room/:id",
      $session_entry_referrer: "https://t.co",
      $initial_url: `${ORIGIN}/welcome`,
    });
  });

  it("deletes the page title from properties, $set and $set_once", () => {
    const out = scrubEvent(
      {
        uuid: "u",
        event: "$pageview",
        properties: { title: "Zed's table", $title: "x", keep: 1 },
        $set: { title: "t" },
        $set_once: { title: "t", other: 2 },
      } as EV,
      ORIGIN,
    ) as unknown as { properties: Record<string, unknown>; $set: Record<string, unknown>; $set_once: Record<string, unknown> };
    expect(out.properties).toEqual({ keep: 1 });
    expect(out.$set).toEqual({});
    expect(out.$set_once).toEqual({ other: 2 });
  });

  it("never removes the token", () => {
    const out = scrubEvent(base({ token: "phc_x", $current_url: "garbage" }), ORIGIN) as {
      properties: Record<string, unknown>;
    };
    expect(out.properties.token).toBe("phc_x");
  });
});

import { expect, test } from "vitest";
import { NO_GHOSTS, ghostsReducer, landingIds, waitingCardIds, type Ghost, type GhostAction } from "../cardFlight/flightGhosts";

const run = (actions: GhostAction[], from: Ghost[] = NO_GHOSTS) => actions.reduce(ghostsReducer, from);
const own = (id = "g1", cardIds = ["a"]): GhostAction => ({ type: "start", id, cardIds, own: true, viewShown: false });
const other = (id = "o1", cardIds = ["x"]): GhostAction => ({ type: "start", id, cardIds, own: false, viewShown: true });

test("start adds a flying ghost; the same id twice, or no cards, is ignored", () => {
  const s = run([own()]);
  expect(s).toEqual([{ id: "g1", cardIds: ["a"], own: true, status: "flying", arrived: false, viewShown: false }]);
  expect(run([own()], s)).toBe(s);
  expect(run([{ type: "start", id: "e", cardIds: [], own: true, viewShown: false }])).toEqual([]);
});

test("your ghost waits at the pile after arriving until the view shows the cards, then goes in that step", () => {
  const arrived = run([own(), { type: "arrived", id: "g1" }]);
  expect(arrived[0]).toMatchObject({ arrived: true, viewShown: false });
  expect(run([{ type: "viewShowsCards", shownIds: new Set(["a"]) }], arrived)).toEqual([]);
});

test("the view that shows the cards before the flight ends keeps the ghost until it lands", () => {
  const shown = run([own(), { type: "viewShowsCards", shownIds: new Set(["a"]) }]);
  expect(shown[0]).toMatchObject({ viewShown: true, arrived: false, status: "flying" });
  expect(landingIds(shown)).toEqual(new Set(["a"]));
  expect(run([{ type: "arrived", id: "g1" }], shown)).toEqual([]);
});

test("a view that shows only some of the cards changes nothing", () => {
  const s = run([own("g1", ["a", "b"])]);
  expect(run([{ type: "viewShowsCards", shownIds: new Set(["a"]) }], s)).toBe(s);
});

test("another player's ghost is removed the moment it lands (its view already shows the cards)", () => {
  expect(run([other(), { type: "arrived", id: "o1" }])).toEqual([]);
  expect(landingIds(run([other()]))).toEqual(new Set(["x"]));
});

test("a refused move sends your waiting ghost back; it is gone when it has returned", () => {
  const back = run([own(), { type: "arrived", id: "g1" }, { type: "refused" }]);
  expect(back[0].status).toBe("returning");
  expect(run([{ type: "returned", id: "g1" }], back)).toEqual([]);
});

test("the timeout sends back only the ghost it names, and only if the view never confirmed it", () => {
  const s = run([own("g1"), own("g2", ["b"])]);
  const t = run([{ type: "timeout", id: "g1" }], s);
  expect(t.map((g) => g.status)).toEqual(["returning", "flying"]);
  const confirmed = run([{ type: "viewShowsCards", shownIds: new Set(["a"]) }, { type: "timeout", id: "g1" }], s);
  expect(confirmed.find((g) => g.id === "g1")?.status).toBe("flying");
});

test("refusal never touches other players' ghosts", () => {
  const s = run([other(), own(), { type: "refused" }]);
  expect(s.find((g) => g.id === "o1")?.status).toBe("flying");
  expect(s.find((g) => g.id === "g1")?.status).toBe("returning");
});

test("the view showing the cards while a ghost flies back ends it at once (the move happened after all)", () => {
  const back = run([own(), { type: "refused" }]);
  expect(run([{ type: "viewShowsCards", shownIds: new Set(["a"]) }], back)).toEqual([]);
});

test("a late arrival of a returning or unknown ghost changes nothing", () => {
  const back = run([own(), { type: "refused" }]);
  expect(run([{ type: "arrived", id: "g1" }], back)).toBe(back);
  expect(run([{ type: "returned", id: "nope" }], back)).toBe(back);
});

test("unmount removes everything", () => {
  expect(run([own(), other(), { type: "unmount" }])).toEqual([]);
  expect(run([{ type: "unmount" }])).toBe(NO_GHOSTS);
});

test("an eat ghost (synthetic ids, view already shown) is removed the step it lands and never waits for the view", () => {
  const s = run([{ type: "start", id: "eat-1", cardIds: ["eat-1-0", "eat-1-1"], own: false, viewShown: true }]);
  expect(waitingCardIds(s)).toEqual([]);
  expect(run([{ type: "arrived", id: "eat-1" }], s)).toEqual([]);
});

test("waitingCardIds lists the cards still waiting for the view", () => {
  const s = run([own("g1", ["a", "b"]), other()]);
  expect(waitingCardIds(s)).toEqual(["a", "b"]);
});

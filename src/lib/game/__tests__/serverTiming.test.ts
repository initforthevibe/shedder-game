import { describe, expect, it } from "vitest";
import { createServerTimer, formatServerTiming } from "../serverTiming";

function clock(...values: number[]) {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
}

describe("formatServerTiming", () => {
  it("joins entries with one decimal", () => {
    expect(formatServerTiming([{ name: "load", ms: 12.34 }, { name: "persist", ms: 40 }])).toBe(
      "load;dur=12.3, persist;dur=40",
    );
  });
  it("drops bad names and non-finite values, clamps negatives", () => {
    expect(
      formatServerTiming([
        { name: "a b", ms: 1 },
        { name: "x", ms: NaN },
        { name: "y", ms: -5 },
      ]),
    ).toBe("y;dur=0");
  });
});

describe("createServerTimer", () => {
  it("records phases in order and a total", async () => {
    // start=0, load 10..22, persist 30..70, header at 90
    const t = createServerTimer(clock(0, 10, 22, 30, 70, 90));
    expect(await t.time("load", () => "a")).toBe("a");
    await t.time("persist", async () => 1);
    expect(t.header()).toBe("load;dur=12, persist;dur=40, total;dur=90");
  });
  it("adds repeated phases together", () => {
    const t = createServerTimer(clock(0, 100));
    t.add("db", 5);
    t.add("db", 7);
    expect(t.header()).toBe("db;dur=12, total;dur=100");
  });
  it("still records a phase when the function throws", async () => {
    const t = createServerTimer(clock(0, 10, 25, 30));
    await expect(t.time("apply", () => { throw new Error("x"); })).rejects.toThrow("x");
    expect(t.header()).toBe("apply;dur=15, total;dur=30");
  });
});

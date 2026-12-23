import { expect, test } from "vitest";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { useWindowLine, windowLineVisible } from "../useWindowLine";

// DEV-1169: the hint depends on this device's stored tips state, which the server cannot read.

test("a hint shows only while tips are on and this window's hint is unseen", () => {
  expect(windowLineVisible({ on: true, seen: new Set(), tour: false }, "win.slap")).toBe(true);
  expect(windowLineVisible({ on: true, seen: new Set(["win.slap"]), tour: false }, "win.slap")).toBe(false);
  expect(windowLineVisible({ on: false, seen: new Set(), tour: false }, "win.slap")).toBe(false);
  expect(windowLineVisible({ on: true, seen: new Set(["win.joker"]), tour: false }, "win.slap")).toBe(true);
});

test("the server renders no hint, so the hydrating render matches whatever the device has seen", () => {
  function Hint() {
    return createElement("p", null, useWindowLine("win.slap") ?? "none");
  }
  expect(renderToString(createElement(Hint))).toBe("<p>none</p>");
});

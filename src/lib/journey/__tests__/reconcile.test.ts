import { describe, expect, test } from "vitest";
import { reconcileProgress } from "../merge";

describe("reconcileProgress (what to do after a pull)", () => {
  test("equal maps: nothing to write or push", () => {
    const r = reconcileProgress({ 1: 2, 2: 1 }, { 1: 2, 2: 1 });
    expect(r).toEqual({ merged: { 1: 2, 2: 1 }, writeLocal: false, pushServer: false });
  });
  test("the account knows more: rewrite the device, nothing to push", () => {
    const r = reconcileProgress({ 1: 1 }, { 1: 2, 2: 1 });
    expect(r.merged).toEqual({ 1: 2, 2: 1 });
    expect(r.writeLocal).toBe(true);
    expect(r.pushServer).toBe(false);
  });
  test("the device knows more: push it, the device copy stays", () => {
    const r = reconcileProgress({ 1: 3, 2: 2, 3: 1 }, { 1: 3 });
    expect(r.merged).toEqual({ 1: 3, 2: 2, 3: 1 });
    expect(r.writeLocal).toBe(false);
    expect(r.pushServer).toBe(true);
  });
  test("each knows something: both sides change and the higher star wins per level", () => {
    const r = reconcileProgress({ 1: 1, 2: 3 }, { 1: 2, 2: 1 });
    expect(r.merged).toEqual({ 1: 2, 2: 3 });
    expect(r.writeLocal).toBe(true);
    expect(r.pushServer).toBe(true);
  });
  test("both empty: nothing", () => {
    expect(reconcileProgress({}, {})).toEqual({ merged: {}, writeLocal: false, pushServer: false });
  });
});

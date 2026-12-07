import { describe, expect, it } from "vitest";
import { donutSegments, nearestIndex, niceScale, trend } from "./overview";

describe("overview helpers", () => {
  it("trend compares with the previous period", () => {
    expect(trend(5, 5)).toEqual({ kind: "flat" });
    expect(trend(3, 0)).toEqual({ kind: "new" });
    expect(trend(15, 10)).toEqual({ kind: "up", percent: 50 });
    expect(trend(5, 10)).toEqual({ kind: "down", percent: 50 });
    expect(trend(1000, 999)).toEqual({ kind: "flat" });
  });

  it("niceScale rounds the axis up to friendly steps", () => {
    expect(niceScale(0)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
    expect(niceScale(3)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
    expect(niceScale(37)).toEqual({ max: 40, ticks: [0, 10, 20, 30, 40] });
    expect(niceScale(81).max).toBe(100);
    expect(niceScale(1234).max).toBe(2000);
  });

  it("nearestIndex clamps to the data", () => {
    expect(nearestIndex(0, 100, 5)).toBe(0);
    expect(nearestIndex(49, 100, 5)).toBe(2);
    expect(nearestIndex(500, 100, 5)).toBe(4);
    expect(nearestIndex(10, 100, 1)).toBe(0);
  });

  it("donutSegments skips empty slices", () => {
    const segments = donutSegments([
      { key: "a", value: 3 },
      { key: "b", value: 0 },
      { key: "c", value: 1 },
    ]);
    expect(segments.map((s) => [s.key, s.start, s.share])).toEqual([
      ["a", 0, 0.75],
      ["c", 0.75, 0.25],
    ]);
    expect(donutSegments([{ value: 0 }])).toEqual([]);
  });
});

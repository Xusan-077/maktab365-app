import { describe, expect, it } from "vitest";
import { findExtrema, findRoots, niceTicks, sampleCurve } from "./graph";

describe("graph", () => {
  it("x² − 2x − 3: ildizlar −1 va 3, cho'qqi (1; −4)", () => {
    const fn = (x: number) => x * x - 2 * x - 3;
    const roots = findRoots(fn, [-6, 6]);
    expect(roots).toHaveLength(2);
    expect(roots[0]).toBeCloseTo(-1, 6);
    expect(roots[1]).toBeCloseTo(3, 6);
    const [vertex] = findExtrema(fn, [-6, 6]);
    expect(vertex!.x).toBeCloseTo(1, 4);
    expect(vertex!.y).toBeCloseTo(-4, 6);
  });

  it("urinma ildiz (D = 0) bitta ildiz sifatida topiladi", () => {
    const roots = findRoots((x) => (x - 2) ** 2, [-6, 6]);
    expect(roots).toHaveLength(1);
    expect(roots[0]).toBeCloseTo(2, 3);
  });

  it("D < 0 — ildiz yo'q; 1/x uzilishi ildiz emas", () => {
    expect(findRoots((x) => x * x + 1, [-6, 6])).toEqual([]);
    expect(findRoots((x) => 1 / x, [-5, 5])).toEqual([]);
  });

  it("aniqlanmagan nuqtada chiziq uziladi", () => {
    const segments = sampleCurve((x) => Math.sqrt(x), [-4, 4], [-1, 3], 80);
    expect(segments).toHaveLength(1);
    expect(segments[0]![0]!.x).toBeGreaterThanOrEqual(0);
  });

  it("bo'linmalar butun qadamda", () => {
    expect(niceTicks([-6, 6])).toEqual([-6, -4, -2, 0, 2, 4, 6]);
    expect(niceTicks([0, 1], 5)).toEqual([0, 0.2, 0.4, 0.6, 0.8, 1]);
  });
});

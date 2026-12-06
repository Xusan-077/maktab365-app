import { describe, expect, it } from "vitest";
import { fitScale } from "./background";

describe("fitScale", () => {
  it("letterbox masshtabi", () => {
    expect(fitScale(960, 1000)).toBe(0.5);
    expect(fitScale(0, 100)).toBe(0);
  });

  it("chetdan bo'shliq ayiriladi", () => {
    expect(fitScale(1440, 900, 20)).toBeCloseTo(Math.min(1400 / 1920, 860 / 1080), 6);
    expect(fitScale(30, 30, 20)).toBe(0);
  });
});

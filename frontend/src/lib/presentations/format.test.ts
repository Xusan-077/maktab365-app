import { describe, expect, it } from "vitest";
import { fillDemoTemplate, formatNumber, snapToStep, UNDEFINED_VALUE, valueSign } from "./format";

describe("format", () => {
  it("son kerakli kasr bilan, −0 yo'q, NaN — tire", () => {
    expect(formatNumber(2.5, "en", 2)).toBe("2.5");
    expect(formatNumber(1 / 3, "en", 2)).toBe("0.33");
    expect(formatNumber(-0.0001, "en", 2)).toBe("0");
    expect(formatNumber(Number.NaN, "en")).toBe(UNDEFINED_VALUE);
    expect(formatNumber(2.5, "ru", 2)).toBe("2,5");
  });

  it("ishora", () => {
    expect(valueSign(-1)).toBe("negative");
    expect(valueSign(0)).toBe("zero");
    expect(valueSign(3)).toBe("positive");
    expect(valueSign(Number.NaN)).toBeNull();
  });

  it("demo shabloni: {n}, {result}, {sign}", () => {
    const demo = {
      template: "D = {n} → {sign}",
      sign_labels: { negative: "yo'q", zero: "bitta", positive: "ikkita" },
    };
    expect(fillDemoTemplate(demo, 0, 0, "en")).toBe("D = 0 → bitta");
    expect(fillDemoTemplate(demo, -2, -2, "en")).toBe("D = -2 → yo'q");
    expect(fillDemoTemplate({ template: "√{n} = {result}" }, 2, Math.SQRT2, "en")).toBe(
      "√2 = 1.4142",
    );
  });

  it("slayder qadami", () => {
    expect(snapToStep(0.30000000000000004, 0, 0.1)).toBe(0.3);
    expect(snapToStep(2.2, -3, 0.5)).toBe(2);
  });
});

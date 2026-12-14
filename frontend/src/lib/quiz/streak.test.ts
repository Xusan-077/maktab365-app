import { describe, expect, it } from "vitest";
import { streakOf } from "./streak";

describe("streakOf", () => {
  it("faqat oxiridagi ketma-ket to'g'ri javoblar", () => {
    expect(streakOf([])).toBe(0);
    expect(streakOf([true, true, true])).toBe(3);
    expect(streakOf([true, false, true, true])).toBe(2);
    expect(streakOf([true, true, false])).toBe(0);
  });
});

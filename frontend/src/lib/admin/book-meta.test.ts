import { describe, expect, it } from "vitest";
import { publishedYearProblem, toPublishedYear } from "./book-meta";

describe("nashr yili", () => {
  const now = new Date("2026-12-12T00:00:00Z");

  it("bo'sh — ixtiyoriy, null bo'lib ketadi", () => {
    expect(publishedYearProblem("", now)).toBeNull();
    expect(toPublishedYear(" ")).toBeNull();
  });

  it("1990 dan keyingi yilgacha qabul qilinadi", () => {
    expect(publishedYearProblem("1990", now)).toBeNull();
    expect(publishedYearProblem("2027", now)).toBeNull();
    expect(toPublishedYear("2021")).toBe(2021);
  });

  it("oraliqdan tashqari yoki butun son bo'lmasa — xato", () => {
    for (const bad of ["1989", "2028", "20a1", "2020.5", "-2020"]) {
      expect(publishedYearProblem(bad, now)).toBe("yearOutOfRange");
    }
  });
});

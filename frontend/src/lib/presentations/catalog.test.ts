import { describe, expect, it } from "vitest";
import {
  cardSummary,
  catalogHref,
  featuredSlideTypes,
  hasCatalogFilters,
  parseCatalogFilters,
} from "./catalog";

describe("parseCatalogFilters", () => {
  it("URL'dagi `q`, `sinf`, `fan` ni o'qiydi", () => {
    expect(parseCatalogFilters(new URLSearchParams("q=+parabola+&sinf=9&fan=algebra"))).toEqual({
      q: "parabola",
      grade: 9,
      subject: "algebra",
    });
  });

  it("yaroqsiz qiymatlarni tashlaydi", () => {
    expect(parseCatalogFilters({ q: "  ", sinf: "12", fan: "Alg ebra" })).toEqual({
      q: undefined,
      grade: undefined,
      subject: undefined,
    });
    expect(parseCatalogFilters({ sinf: ["5", "6"] }).grade).toBe(5);
    expect(parseCatalogFilters({ q: "a".repeat(150) }).q).toHaveLength(100);
  });
});

describe("catalogHref", () => {
  it("bo'shlarni tashlaydi, tartib barqaror", () => {
    expect(catalogHref({})).toBe("/presentations");
    expect(catalogHref({ subject: "bio", grade: 6, q: "hujayra" })).toBe(
      "/presentations?q=hujayra&sinf=6&fan=bio",
    );
  });

  it("parse bilan aylanma", () => {
    const filters = { q: "x² + 1", grade: 9, subject: "algebra" };
    const href = catalogHref(filters);
    expect(parseCatalogFilters(new URLSearchParams(href.split("?")[1]))).toEqual(filters);
  });

  it("hasCatalogFilters", () => {
    expect(hasCatalogFilters({})).toBe(false);
    expect(hasCatalogFilters({ grade: 1 })).toBe(true);
  });
});

describe("cardSummary", () => {
  it("rich-text belgilarini olib tashlaydi", () => {
    expect(cardSummary("**Belgilarni** *taniymiz*")).toBe("Belgilarni taniymiz");
  });

  it("uzun matnni so'z chegarasida kesadi", () => {
    const text = "Diskriminantni topamiz va parabolani jonli ko'ramiz, so'ng testda tekshiramiz.";
    const short = cardSummary(text, 40);
    expect(short.endsWith("…")).toBe(true);
    expect(short.length).toBeLessThanOrEqual(41);
    expect(text.startsWith(short.slice(0, -1))).toBe(true);
    expect(short.slice(0, -1)).not.toMatch(/[\s,]$/);
  });
});

describe("featuredSlideTypes", () => {
  it("faqat interaktivlar (tartibda) va oxirida test", () => {
    expect(featuredSlideTypes(["title", "quiz", "graph", "bullets", "match", "goodbye"])).toEqual([
      "graph",
      "match",
      "quiz",
    ]);
    expect(featuredSlideTypes(["title", "bullets"])).toEqual([]);
  });
});

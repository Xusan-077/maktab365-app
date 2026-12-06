import { describe, expect, it } from "vitest";
import { deckCatalogHref, hasDeckFilters, parseDeckFilters } from "./catalog";

describe("parseDeckFilters / deckCatalogHref", () => {
  it("URL'dan filtrlarni o'qiydi va yaroqsizini tashlaydi", () => {
    const params = new URLSearchParams("q=%20okean%20&sinf=9&fan=geografiya");
    expect(parseDeckFilters(params)).toEqual({ q: "okean", grade: 9, subject: "geografiya" });
    expect(parseDeckFilters(new URLSearchParams("sinf=99&fan=../x"))).toEqual({
      q: undefined,
      grade: undefined,
      subject: undefined,
    });
  });

  it("filtrlardan barqaror manzil yasaydi", () => {
    expect(deckCatalogHref({})).toBe("/taqdimot");
    expect(deckCatalogHref({ subject: "geografiya", grade: 9, q: "a b" })).toBe(
      "/taqdimot?q=a+b&sinf=9&fan=geografiya",
    );
    expect(hasDeckFilters({})).toBe(false);
    expect(hasDeckFilters({ grade: 1 })).toBe(true);
  });
});

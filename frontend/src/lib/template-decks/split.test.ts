import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sample from "@/presentation-templates/geografiya/sample.json";
import { validateDeck, type DeckSlide } from "./schema";
import { paginateDeck, partSuffix } from "./split";

const points = (count: number): DeckSlide => ({
  type: "points",
  title: "Bandlar",
  items: Array.from({ length: count }, (_, index) => `Band ${index + 1}`),
});
const table = (count: number): DeckSlide => ({
  type: "table",
  title: "Jadval",
  columns: ["A", "B"],
  rows: Array.from({ length: count }, (_, index) => [`${index}`, "x"]),
});

describe("paginateDeck", () => {
  it("4 tagacha band bo'linmaydi", () => {
    const pages = paginateDeck([points(4)]);
    expect(pages).toHaveLength(1);
    expect(pages[0].part).toBeNull();
    expect(partSuffix(pages[0].part)).toBe("");
  });

  it("7 band 4+3 ga bo'linadi, raqamlash davom etadi", () => {
    const pages = paginateDeck([points(7)]);
    expect(pages.map((page) => page.slide.type === "points" && page.slide.items.length)).toEqual([
      4, 3,
    ]);
    expect(pages.map((page) => partSuffix(page.part))).toEqual([" (1/2)", " (2/2)"]);
    expect(pages.map((page) => page.offset)).toEqual([0, 4]);
    expect(pages.every((page) => page.slideIndex === 0)).toBe(true);
  });

  it("5 band yetim qoldirmay 3+2 ga bo'linadi", () => {
    const pages = paginateDeck([points(5)]);
    expect(pages.map((page) => page.slide.type === "points" && page.slide.items.length)).toEqual([
      3, 2,
    ]);
  });

  it("jadval 6 qatorgacha bo'linmaydi, 7 dan 4+3", () => {
    expect(paginateDeck([table(6)])).toHaveLength(1);
    const pages = paginateDeck([table(7)]);
    expect(pages.map((page) => page.slide.type === "table" && page.slide.rows.length)).toEqual([
      4, 3,
    ]);
  });

  it("namuna: 12 slayd, 7 bandli points tufayli 13 sahifa", () => {
    const { slides } = validateDeck(sample);
    const pages = paginateDeck(slides);
    expect(slides).toHaveLength(12);
    expect(pages).toHaveLength(13);
    expect(pages.filter((page) => page.part)).toHaveLength(2);
  });
});

describe("bo'lish kontrakti (backend `deck_split.py` bilan bir xil)", () => {
  const cases = (
    JSON.parse(
      fs.readFileSync(
        path.resolve(__dirname, "../../../../contracts/fixtures/template-deck-split.json"),
        "utf8",
      ),
    ) as { cases: { type: string; count: number; parts: number[] }[] }
  ).cases;

  it.each(cases)("$type × $count → $parts", ({ type, count, parts }) => {
    const slide = (
      type === "table"
        ? {
            type,
            title: "T",
            columns: ["a", "b"],
            rows: Array.from({ length: count }, () => ["x", "y"]),
          }
        : { type, title: "T", items: Array.from({ length: count }, () => "x") }
    ) as DeckSlide;
    const sizes = paginateDeck([slide]).map((page) =>
      "rows" in page.slide
        ? page.slide.rows.length
        : "items" in page.slide
          ? page.slide.items.length
          : 0,
    );
    expect(sizes).toEqual(parts);
  });
});

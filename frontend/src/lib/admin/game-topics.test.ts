import { describe, expect, it } from "vitest";
import { parseGameTopicParams, serializeGameTopicParams, withGameTopicFilter } from "./game-topics";

const parse = (query: string) => parseGameTopicParams(new URLSearchParams(query));

describe("o'yin mavzulari filtrlari (URL)", () => {
  it("o'qiydi", () => {
    expect(parse("sinf=5&tur=erkin&sahifa=2&q=%20poy%20")).toEqual({
      search: "poy",
      grade: 5,
      kind: "free",
      page: 2,
    });
    expect(parse("tur=darslik").kind).toBe("textbook");
  });

  it("yaroqsizlarini tashlaydi", () => {
    expect(parse("sinf=14&tur=x&sahifa=0")).toEqual({
      search: undefined,
      grade: undefined,
      kind: undefined,
      page: undefined,
    });
  });

  it("kanonik ko'rinishda yozadi (1-sahifa va bo'shlar yozilmaydi)", () => {
    expect(serializeGameTopicParams({ grade: 5, kind: "textbook", page: 1 })).toBe(
      "sinf=5&tur=darslik",
    );
    expect(serializeGameTopicParams({ search: "a", kind: "free", page: 3 })).toBe(
      "q=a&tur=erkin&sahifa=3",
    );
    expect(serializeGameTopicParams({})).toBe("");
  });

  it("filtr o'zgarsa sahifa tushadi", () => {
    expect(withGameTopicFilter({ grade: 5, page: 4 }, { grade: 7 })).toEqual({
      grade: 7,
      page: undefined,
    });
  });
});

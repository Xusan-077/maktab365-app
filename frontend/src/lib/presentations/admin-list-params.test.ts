import { describe, expect, it } from "vitest";
import {
  parsePresentationListParams,
  serializePresentationListParams,
  withPresentationFilter,
} from "./admin-list-params";

const parse = (query: string) => parsePresentationListParams(new URLSearchParams(query));

describe("admin taqdimotlar filtrlari (URL)", () => {
  it("o'qiydi", () => {
    expect(parse("q=%20parab%20&sinf=9&fan=algebra&tema=math&holat=qoralama&sahifa=2")).toEqual({
      q: "parab",
      grade: 9,
      book_subject: "algebra",
      subject: "math",
      status: "draft",
      page: 2,
    });
    expect(parse("holat=nashr").status).toBe("published");
  });

  it("yaroqsizlarini tashlaydi", () => {
    expect(parse("sinf=12&fan=Bad%20Slug&tema=kimyo&holat=x&sahifa=1")).toEqual({});
  });

  it("kanonik ko'rinishda yozadi va qaytadan o'qiydi", () => {
    const params = { grade: 5, book_subject: "tarix", status: "published" as const, page: 3 };
    const query = serializePresentationListParams(params);
    expect(query).toBe("sinf=5&fan=tarix&holat=nashr&sahifa=3");
    expect(parse(query)).toEqual(params);
    expect(serializePresentationListParams({})).toBe("");
  });

  it("filtr o'zgarsa sahifa tushadi, bo'sh kalit olib tashlanadi", () => {
    expect(withPresentationFilter({ grade: 5, q: "a", page: 4 }, { grade: undefined })).toEqual({
      q: "a",
    });
  });
});

import { describe, expect, it } from "vitest";
import { parseLibraryParams, serializeLibraryParams, withLibraryFilter } from "./list-params";

const parse = (query: string) => parseLibraryParams(new URLSearchParams(query));

describe("Kutubxona ro'yxati URL parametrlari", () => {
  it("barcha filtrlarni o'qiydi", () => {
    expect(
      parse("q=%20abc%20&type=badiiy-kitoblar&grade=7&language=ru&status=draft&page=3"),
    ).toEqual({
      search: "abc",
      type: "badiiy-kitoblar",
      grade: 7,
      language: "ru",
      status: "draft",
      page: 3,
    });
  });

  it("yaroqsiz qiymatlarni jim tashlaydi", () => {
    expect(parse("grade=99&language=xx&status=foo&page=0&type=Bad%20Slug")).toEqual({
      search: undefined,
      type: undefined,
      grade: undefined,
      language: undefined,
      status: undefined,
      page: undefined,
    });
  });

  it("kanonik tartibda yozadi, 1-sahifani yozmaydi", () => {
    expect(serializeLibraryParams({ page: 1, grade: 7, search: "x" })).toBe("q=x&grade=7");
    expect(
      serializeLibraryParams({
        page: 2,
        status: "published",
        language: "uz",
        grade: 5,
        type: "boshqa",
        search: "a",
      }),
    ).toBe("q=a&type=boshqa&grade=5&language=uz&status=published&page=2");
  });

  it("filtr o'zgarsa sahifa 1 ga qaytadi", () => {
    expect(withLibraryFilter({ page: 4, grade: 7 }, { language: "uz" })).toEqual({
      grade: 7,
      language: "uz",
      page: undefined,
    });
  });
});

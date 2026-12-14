import { describe, expect, it } from "vitest";
import {
  bookPageRef,
  legacyBookId,
  legacyBookTarget,
  legacyGradeRedirect,
} from "./legacy-redirect";

const UUID = "57f6e0ce-f3d8-463c-8ffc-7388484d0c8c";

describe("legacyBookId", () => {
  it("eski uuid manzilini taniydi", () => {
    expect(legacyBookId(`/textbooks/${UUID}`)).toBe(UUID);
    expect(legacyBookId(`/textbooks/${UUID}/`)).toBe(UUID);
  });
  it("sinf, slug va chuqur yo'llarni tanimaydi", () => {
    expect(legacyBookId("/textbooks/9")).toBeNull();
    expect(legacyBookId("/textbooks/algebra-9")).toBeNull();
    expect(legacyBookId(`/textbooks/9/${UUID}`)).toBeNull();
    expect(legacyBookId("/textbooks")).toBeNull();
  });
});

describe("legacyGradeRedirect", () => {
  it("?grade=9 ni /textbooks?sinf=9 ga o'tkazadi, qolganini saqlaydi", () => {
    expect(legacyGradeRedirect("/textbooks", "?grade=9")).toBe("/textbooks?sinf=9");
    expect(legacyGradeRedirect("/textbooks", "?grade=9&q=algebra&page=2")).toBe(
      "/textbooks?q=algebra&sinf=9",
    );
  });
  it("yaroqsiz sinf yoki boshqa yo'lda o'tkazmaydi", () => {
    expect(legacyGradeRedirect("/textbooks", "?grade=12")).toBeNull();
    expect(legacyGradeRedirect("/textbooks", "?grade=abc")).toBeNull();
    expect(legacyGradeRedirect("/textbooks", "")).toBeNull();
    expect(legacyGradeRedirect("/textbooks/9", "?grade=9")).toBeNull();
  });
});

describe("legacyBookTarget", () => {
  const book = { grade: 9, slug: "9-sinf-algebra" };
  it("o'qish oynasiga o'tkazadi va ?page= ni saqlaydi", () => {
    expect(legacyBookTarget(book, "")).toBe("/textbooks/9/9-sinf-algebra/read");
    expect(legacyBookTarget(book, "?page=12")).toBe("/textbooks/9/9-sinf-algebra/read?page=12");
  });
  it("boshqa parametrlarni (slides) saqlaydi", () => {
    expect(legacyBookTarget(book, "?page=3&slides=c1&slide=2")).toBe(
      "/textbooks/9/9-sinf-algebra/read?page=3&slides=c1&slide=2",
    );
    expect(legacyBookTarget(book, "?slides=c1")).toBe("/textbooks/9/9-sinf-algebra/read?slides=c1");
  });
});

describe("bookPageRef", () => {
  it("kitob sahifasi yo'lini taniydi", () => {
    expect(bookPageRef("/textbooks/9/9-sinf-algebra")).toEqual({
      grade: 9,
      slug: "9-sinf-algebra",
    });
    expect(bookPageRef("/textbooks/11/x/")).toEqual({ grade: 11, slug: "x" });
  });
  it("o'qish oynasi, sinf va boshqa yo'llarni tanimaydi", () => {
    expect(bookPageRef("/textbooks/9/x/read")).toBeNull();
    expect(bookPageRef("/textbooks/9")).toBeNull();
    expect(bookPageRef("/textbooks/abc/x")).toBeNull();
    expect(bookPageRef("/subjects/9/x")).toBeNull();
  });
});

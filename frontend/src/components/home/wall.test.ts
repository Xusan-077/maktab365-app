import { describe, expect, it } from "vitest";
import type { PdfBook } from "@/lib/pdf-books/api";
import { wallBooks, wallOffset, wallStyle } from "./wall";

const book = (id: string, grade: number, cover: string | null) =>
  ({ id, slug: id, grade, cover, subject_title: { uz: id } }) as unknown as PdfBook;

describe("wallBooks", () => {
  it("rasmlilar birinchi, sinflar navbat bilan; kam bo'lsa takrorlanadi", () => {
    const list = wallBooks([
      book("x", 1, null),
      book("a", 9, "/a"),
      book("b", 9, "/b"),
      book("c", 5, "/c"),
    ]);
    expect(list.slice(0, 4).map((item) => item.id)).toEqual(["a", "c", "b", "x"]);
    expect(list).toHaveLength(14);
  });

  it("kitob yo'q — devor yo'q", () => expect(wallBooks([])).toEqual([]));
});

describe("devor joylashuvi", () => {
  it("o'rin aylana bo'ylab hisoblanadi", () => {
    expect(wallOffset(0, 0, 14)).toBe(0);
    expect(wallOffset(13, 0, 14)).toBe(-1);
    expect(wallOffset(1, 15, 14)).toBe(0);
  });

  it("uzoqdagi karta ko'rinmaydi", () => {
    expect(wallStyle(0).visibility).toBe("visible");
    expect(wallStyle(7).visibility).toBe("hidden");
  });
});

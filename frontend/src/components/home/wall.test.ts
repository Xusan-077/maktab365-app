import { describe, expect, it } from "vitest";
import type { PdfBook } from "@/lib/pdf-books/api";
import { wallBooks, wallOffset, wallStyle } from "./wall";

const book = (slug: string, grade: number) =>
  ({
    id: `id-${slug}`,
    slug,
    grade,
    cover: `/${slug}`,
    subject_title: { uz: slug },
  }) as unknown as PdfBook;

describe("wallBooks", () => {
  it("faqat berilgan kitoblar, berilgan tartibda; kam bo'lsa takrorlanadi", () => {
    const list = wallBooks([book("a", 1), book("b", 7), book("c", 9)], ["c", "missing", "b"]);
    expect(list.slice(0, 3).map((item) => item.slug)).toEqual(["c", "b", "c"]);
    expect(list.every((item) => item.grade !== 1)).toBe(true);
    expect(list).toHaveLength(14);
  });

  it("kitob yo'q — devor yo'q", () => expect(wallBooks([], ["a"])).toEqual([]));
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

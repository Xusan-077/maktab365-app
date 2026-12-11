import { describe, expect, it } from "vitest";
import type { PdfBook } from "@/lib/pdf-books/api";
import { duplicateTitleIds } from "./duplicate-titles";

const book = (id: string, title: string, grade = 9, language = "uz") =>
  ({ id, title: { uz: title }, grade, language }) as unknown as PdfBook;

describe("duplicateTitleIds", () => {
  it("nomi, sinfi va tili bir xil kitoblarni topadi", () => {
    const ids = duplicateTitleIds(
      [
        book("a", "Geografiya"),
        book("b", "Geografiya "),
        book("c", "Geografiya", 9, "ru"),
        book("d", "Geografiya", 8),
        book("e", "Fizika"),
      ],
      "uz",
    );
    expect([...ids].sort()).toEqual(["a", "b"]);
  });
});

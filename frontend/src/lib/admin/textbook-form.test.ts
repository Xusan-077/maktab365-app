import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AdminPdfBook } from "./types";
import {
  saveTextbook,
  textbookValues,
  type TextbookFormValues,
  type TextbookSaveDeps,
} from "./textbook-form";

vi.mock("@/lib/pdf/thumbnail", () => ({
  shrinkCoverImage: async (file: File) => file,
  renderCover: async () => new File(["png"], "cover.webp", { type: "image/webp" }),
}));

const BOOK = {
  id: "b1",
  title: { uz: "Algebra 9", ru: "Алгебра 9" },
  grade: 9,
  subject: "algebra",
  language: "uz",
  description: "Tavsif",
  chapters: [{ id: "c1", title: "Kirish", page: 1, children: [] }],
  cover_mode: "auto",
  has_file: true,
  page_count: 10,
} as unknown as AdminPdfBook;

const image = new File(["x"], "c.png", { type: "image/png" });

function deps() {
  const api = {
    updatePdfBook: vi.fn(async (_id: string, patch: object) => ({ ...BOOK, ...patch })),
    upload: vi.fn(async () => ({ path: "covers/new.webp" })),
  };
  const pdfUrl = vi.fn(async () => ({ url: "https://x/b1.pdf" }));
  // Mock'lar API'ning faqat kerakli qismini qaytaradi.
  return { api, pdfUrl } as unknown as TextbookSaveDeps & {
    api: typeof api;
    pdfUrl: typeof pdfUrl;
  };
}

let values: TextbookFormValues;
beforeEach(() => {
  values = textbookValues(BOOK);
});

describe("textbookValues", () => {
  it("kitobdan forma qiymatlari", () => {
    expect(values.title).toEqual({ uz: "Algebra 9", ru: "Алгебра 9", en: "" });
    expect(values.grade).toBe("9");
    expect(values.cover).toEqual({ mode: "auto", image: null });
    expect(values.details.description).toBe("Tavsif");
    expect(values.details.chapters.map((row) => row.title)).toEqual(["Kirish"]);
  });
});

describe("saveTextbook", () => {
  it("faqat maydonlar: bitta PATCH (nom, sinf, fan, til, tavsif, mundarija), muqova yo'q", async () => {
    const d = deps();
    values.title.uz = "Algebra 9-sinf";
    const result = await saveTextbook(d, BOOK, values, { data: true, cover: false });
    expect(result.status).toBe("saved");
    expect(d.api.updatePdfBook).toHaveBeenCalledTimes(1);
    const [id, patch] = d.api.updatePdfBook.mock.calls[0]!;
    expect(id).toBe("b1");
    expect(patch).toMatchObject({
      title: { uz: "Algebra 9-sinf", ru: "Алгебра 9" },
      grade: 9,
      subject: "algebra",
      language: "uz",
      description: "Tavsif",
      chapters: [{ id: "c1", title: "Kirish", page: 1 }],
    });
    expect(d.api.upload).not.toHaveBeenCalled();
  });

  it("maydonlar + o'z rasmi: avval PATCH, keyin rasm yuklanib muqova yoziladi", async () => {
    const d = deps();
    values.cover = { mode: "custom", image };
    const result = await saveTextbook(d, BOOK, values, { data: true, cover: true });
    expect(d.api.updatePdfBook).toHaveBeenCalledTimes(2);
    expect(d.api.upload).toHaveBeenCalledTimes(1);
    expect(d.api.updatePdfBook.mock.calls[1]![1]).toEqual({
      cover_mode: "custom",
      cover: "covers/new.webp",
    });
    expect(result).toMatchObject({ status: "saved", book: { cover_mode: "custom" } });
  });

  it("faqat muqova (auto): maydon PATCH yuborilmaydi", async () => {
    const d = deps();
    values.cover = { mode: "auto", image: null };
    await saveTextbook(d, BOOK, values, { data: false, cover: true });
    expect(d.api.updatePdfBook).toHaveBeenCalledTimes(1);
    expect(d.api.updatePdfBook.mock.calls[0]![1]).toEqual({ cover_mode: "auto" });
  });

  it("PDF 1-beti: saqlangan PDF URL'i olinadi", async () => {
    const d = deps();
    values.cover = { mode: "first_page", image: null };
    await saveTextbook(d, BOOK, values, { data: false, cover: true });
    expect(d.pdfUrl).toHaveBeenCalledTimes(1);
    expect(d.api.updatePdfBook.mock.calls[0]![1]).toMatchObject({ cover_mode: "first_page" });
  });

  it("maydon PATCH rad etilsa hech narsa yarim saqlanmaydi", async () => {
    const d = deps();
    d.api.updatePdfBook.mockRejectedValueOnce(new Error("400"));
    values.cover = { mode: "custom", image };
    await expect(saveTextbook(d, BOOK, values, { data: true, cover: true })).rejects.toThrow("400");
    expect(d.api.upload).not.toHaveBeenCalled();
  });

  it("muqova bosqichi xatosi — ma'lumot saqlangan, natija cover_failed", async () => {
    const d = deps();
    d.api.upload.mockRejectedValueOnce(new Error("upload"));
    values.title.uz = "Yangi";
    values.cover = { mode: "custom", image };
    const result = await saveTextbook(d, BOOK, values, { data: true, cover: true });
    expect(result.status).toBe("cover_failed");
    expect(result.book.title.uz).toBe("Yangi");
  });
});

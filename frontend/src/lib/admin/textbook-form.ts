import type { BookKind } from "@/lib/pdf/book-kind";
import type { AdminApi } from "./api";
import { toPublishedYear, type BookLanguage } from "./book-meta";
import { fromApi, toPayload, type ChapterDraft } from "./chapters";
import { applyCover, type CoverChoice } from "./cover";
import type { AdminPdfBook, AdminPdfBookPatch } from "./types";

/** Darslik tahririning yagona formasi: asosiy ma'lumot, muqova, tavsif va mundarija. */
export interface TextbookFormValues {
  title: { uz: string; ru: string; en: string };
  grade: string;
  subject: string;
  /** Til, tur va nashr yili (yil matn ko'rinishida: bo'sh — kiritilmagan). */
  meta: { language: BookLanguage; kind: BookKind; year: string };
  cover: CoverChoice;
  details: { description: string; chapters: ChapterDraft[] };
}

/** «N ta o'zgarish» uchun maydon guruhlari (`countDirtyGroups`). */
export const TEXTBOOK_GROUPS = {
  main: ["title", "grade", "subject", "meta"],
  cover: ["cover"],
  description: ["details.description"],
  chapters: ["details.chapters"],
} as const;

export function textbookValues(book: AdminPdfBook): TextbookFormValues {
  return {
    title: { uz: book.title.uz, ru: book.title.ru ?? "", en: book.title.en ?? "" },
    grade: String(book.grade),
    subject: book.subject,
    meta: {
      language: (book.language ?? "uz") as BookLanguage,
      kind: book.kind ?? "book",
      year: book.published_year ? String(book.published_year) : "",
    },
    cover: { mode: book.cover_mode ?? "auto", image: null },
    details: { description: book.description ?? "", chapters: fromApi(book.chapters ?? []) },
  };
}

function fieldsPatch(values: TextbookFormValues): AdminPdfBookPatch {
  const ru = values.title.ru.trim();
  const en = values.title.en.trim();
  return {
    title: { uz: values.title.uz.trim(), ...(ru && { ru }), ...(en && { en }) },
    grade: Number(values.grade),
    subject: values.subject,
    language: values.meta.language,
    kind: values.meta.kind,
    published_year: toPublishedYear(values.meta.year),
    description: values.details.description.trim(),
    chapters: toPayload(values.details.chapters),
  };
}

export type TextbookSaveResult =
  | { status: "saved"; book: AdminPdfBook }
  | { status: "cover_failed"; book: AdminPdfBook; error: unknown };

export interface TextbookSaveDeps {
  api: Pick<AdminApi, "updatePdfBook" | "upload">;
  /** «PDF 1-beti» muqovasi uchun saqlangan PDF'ning o'qish URL'i. */
  pdfUrl: () => Promise<{ url: string }>;
}

/**
 * Bitta «Saqlash»: avval maydonlar va mundarija bitta `PATCH` bilan (xato bo'lsa — hech narsa
 * saqlanmagan, xato yuqoriga ko'tariladi), so'ng o'zgargan bo'lsa muqova. Muqova xatosi ma'lumotni
 * bekor qilmaydi: `cover_failed` qaytadi va chaqiruvchi muqovani qayta yuborish uchun qoldiradi.
 */
export async function saveTextbook(
  deps: TextbookSaveDeps,
  book: AdminPdfBook,
  values: TextbookFormValues,
  dirty: { data: boolean; cover: boolean },
): Promise<TextbookSaveResult> {
  let saved = book;
  if (dirty.data) saved = await deps.api.updatePdfBook(book.id, fieldsPatch(values));
  if (!dirty.cover) return { status: "saved", book: saved };
  try {
    const pdf = values.cover.mode === "first_page" ? await deps.pdfUrl() : undefined;
    saved = await applyCover(deps.api, book.id, values.cover, pdf);
    return { status: "saved", book: saved };
  } catch (error) {
    return { status: "cover_failed", book: saved, error };
  }
}

import type { AdminApi } from "@/lib/admin/api";
import type { AdminBook, AdminBookPatch, AdminLibraryApi } from "./admin-api";

/** Kutubxona kitobi muqovasi: o'zgarmaydi, PDF 1-betidan avtomatik yoki tanlangan rasm. */
export type LibraryCoverChoice = "keep" | "auto" | File;

/** «N ta o'zgarish» uchun maydon guruhlari (`countDirtyGroups`; muqova alohida qo'shiladi). */
export const LIBRARY_GROUPS = {
  main: ["title", "author", "bookType", "readingMode", "grade", "language"],
  description: ["description"],
  chapters: ["chapters"],
} as const;

/** Kitob `PATCH` i (Kutubxona API) va fayl yuklash (umumiy admin API). */
export interface LibrarySaveDeps {
  update: AdminLibraryApi["update"];
  upload: AdminApi["upload"];
}

export type LibrarySaveResult =
  | { status: "saved"; book: AdminBook }
  | { status: "cover_failed"; book: AdminBook; error: unknown };

/**
 * Bitta «Saqlash»: avval ma'lumot `PATCH` (xato bo'lsa hech narsa saqlanmaydi va xato ko'tariladi),
 * so'ng o'zgargan bo'lsa muqova. Muqova xatosi ma'lumotni bekor qilmaydi — `cover_failed`.
 */
export async function saveLibraryBook(
  deps: LibrarySaveDeps,
  id: string,
  patch: AdminBookPatch | null,
  cover: LibraryCoverChoice,
  current?: AdminBook,
): Promise<LibrarySaveResult> {
  let saved = current as AdminBook;
  if (patch) saved = await deps.update(id, patch);
  if (cover === "keep") return { status: "saved", book: saved };
  try {
    if (cover === "auto") {
      // Backend bo'sh muqovada uni PDF'ning 1-betidan qayta oladi.
      saved = await deps.update(id, { cover_image: "" });
    } else {
      const uploaded = await deps.upload(cover, "cover");
      saved = await deps.update(id, { cover_image: uploaded.path });
    }
    return { status: "saved", book: saved };
  } catch (error) {
    return { status: "cover_failed", book: saved, error };
  }
}

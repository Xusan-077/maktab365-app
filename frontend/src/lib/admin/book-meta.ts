/** Darslik tili (backend `LanguageEnum`). */
export const BOOK_LANGUAGES = ["uz", "ru", "en"] as const;
export type BookLanguage = (typeof BOOK_LANGUAGES)[number];

/** Backend `validate_published_year` bilan bir xil: 1990 dan keyingi yilgacha. */
export const PUBLISHED_YEAR_MIN = 1990;

/** Nashr yili maydoni (matn): bo'sh — ixtiyoriy, aks holda butun son va oraliq ichida. */
export function publishedYearProblem(value: string, now = new Date()): "yearOutOfRange" | null {
  const text = value.trim();
  if (!text) return null;
  const year = Number(text);
  const valid = /^\d{4}$/.test(text) && year >= PUBLISHED_YEAR_MIN && year <= now.getFullYear() + 1;
  return valid ? null : "yearOutOfRange";
}

export const toPublishedYear = (value: string): number | null =>
  value.trim() ? Number(value.trim()) : null;

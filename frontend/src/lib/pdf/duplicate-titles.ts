import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import type { PdfBook } from "@/lib/pdf-books/api";

/**
 * Ro'yxatda nomi, sinfi va tili bir xil kitoblar (masalan, bir fanning ikki nashri): kartada ularni
 * ajratish uchun qo'shimcha belgi (betlar soni) kerak. Qaytaradi — shunday kitoblar id'lari.
 */
export function duplicateTitleIds(books: PdfBook[], locale: Locale): Set<string> {
  const groups = new Map<string, string[]>();
  for (const book of books) {
    const key = [
      book.grade,
      book.language,
      getLocalized(book.title, locale).trim().toLowerCase(),
    ].join("|");
    groups.set(key, [...(groups.get(key) ?? []), book.id]);
  }
  return new Set([...groups.values()].filter((ids) => ids.length > 1).flat());
}

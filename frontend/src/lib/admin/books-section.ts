/** `/admin/kitoblar` bo'limlari (tablar): `?bolim=kutubxona|analitika`, standart — maktab darsliklari. */
export type BooksAdminSection = "textbooks" | "library" | "analytics";
export const BOOKS_SECTION_PARAM = "bolim";
const SECTION_TO_URL: Record<Exclude<BooksAdminSection, "textbooks">, string> = {
  library: "kutubxona",
  analytics: "analitika",
};

type Raw = { get(name: string): string | null };

export function booksAdminSection(params: Raw): BooksAdminSection {
  const raw = params.get(BOOKS_SECTION_PARAM);
  if (raw === SECTION_TO_URL.library) return "library";
  if (raw === SECTION_TO_URL.analytics) return "analytics";
  return "textbooks";
}

/** Bo'lim havolasi (query, `?` bilan): darsliklar — bo'sh. */
export function booksSectionQuery(section: BooksAdminSection): string {
  return section === "textbooks" ? "" : `?${BOOKS_SECTION_PARAM}=${SECTION_TO_URL[section]}`;
}

/**
 * Ro'yxat filtrlari query'siga joriy bo'limni qo'shadi (filtr o'zgarganda tab yo'qolmasin).
 * `query` — `?` siz (`serializeBookParams` / `serializeLibraryParams` natijasi).
 */
export function withBooksSection(params: Raw, query: string): string {
  const section = params.get(BOOKS_SECTION_PARAM);
  const parts = [section ? `${BOOKS_SECTION_PARAM}=${encodeURIComponent(section)}` : "", query];
  return parts.filter(Boolean).join("&");
}

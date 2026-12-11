import type { MetadataRoute } from "next";
import { defaultLocale, locales } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/i18n/seo";
import { getAllLibraryBooks } from "@/lib/books/server";
import { getGameTopics } from "@/lib/games/server";
import { getAllBooks } from "@/lib/pdf-books/server";
import { absoluteUrl } from "@/lib/seo/jsonld";
import { GRADES } from "@/types/catalog";
import { gameTopicPath, gradePath, libraryBookPath, pdfBookPath, ROUTES } from "@/lib/utils/routes";

type Entry = { path: string; lastModified?: string; priority: number };

/**
 * Har sahifa barcha tillarda; har til yozuvida boshqa tillar va `x-default` (asosiy til — o'zbekcha)
 * `alternates` sifatida (sahifa `<head>` idagi hreflang bilan bir xil).
 */
function localized({ path, lastModified, priority }: Entry): MetadataRoute.Sitemap {
  const languages: Record<string, string> = Object.fromEntries(
    locales.map((locale) => [locale, absoluteUrl(SITE_URL, locale, path)]),
  );
  languages["x-default"] = absoluteUrl(SITE_URL, defaultLocale, path);
  return locales.map((locale) => ({
    url: absoluteUrl(SITE_URL, locale, path),
    ...(lastModified ? { lastModified } : {}),
    priority,
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [books, libraryBooks, gameTopics] = await Promise.all([
    getAllBooks(),
    getAllLibraryBooks(),
    // O'yinlar backend'i javob bermasa ham sitemap'ning qolgani chiqsin.
    getGameTopics().catch(() => []),
  ]);
  const visibleBooks = books.filter((book) => !book.unverified);
  // Kitobi yo'q sinf (masalan, hali yuklanmagan 11-sinf) — bo'sh sahifa sitemap'ga kirmaydi.
  const gradesWithBooks = new Set(visibleBooks.map((book) => book.grade));
  const entries: Entry[] = [
    { path: ROUTES.home, priority: 1 },
    { path: ROUTES.textbooks, priority: 0.9 },
    { path: ROUTES.games, priority: 0.7 },
    { path: ROUTES.presentations, priority: 0.7 },
    { path: ROUTES.books, priority: 0.8 },
    { path: ROUTES.about, priority: 0.3 },
    { path: ROUTES.help, priority: 0.3 },
    // Sinf sahifasi yo'q — kanonik manzil katalog filtri (`/darsliklar?sinf=N`).
    ...GRADES.filter((grade) => gradesWithBooks.has(grade)).map((grade) => ({
      path: gradePath(grade),
      priority: 0.8,
    })),
    // Backend ro'yxati faqat nashr qilinganlarni beradi; yashirin kitob baribir kirmasin.
    ...visibleBooks.map((book) => ({
      path: pdfBookPath(book),
      lastModified: book.published_at ?? undefined,
      priority: 0.7,
    })),
    // Kutubxona kitoblari (faqat nashr qilinganlar); lastModified — yaratilgan sana.
    ...libraryBooks.map((book) => ({
      path: libraryBookPath(book.slug),
      lastModified: book.created_at,
      priority: 0.6,
    })),
    // O'yin mavzulari (faqat o'ynasa bo'ladiganlar — API shularni beradi).
    ...gameTopics.map((topic) => ({ path: gameTopicPath(topic.slug), priority: 0.6 })),
  ];
  return entries.flatMap(localized);
}

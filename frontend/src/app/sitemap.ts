import type { MetadataRoute } from "next";
import { defaultLocale, locales, type Locale } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/i18n/seo";
import { getAllLibraryBooks } from "@/lib/books/server";
import { getGameTopics } from "@/lib/games/server";
import { getAllBooks } from "@/lib/pdf-books/server";
import { absoluteUrl } from "@/lib/seo/jsonld";
import { GRADES } from "@/types/catalog";
import { gameTopicPath, gradePath, libraryBookPath, pdfBookPath, ROUTES } from "@/lib/utils/routes";

type Entry = { path: string; lastModified?: string; priority: number; only?: readonly Locale[] };

/**
 * Kitob, kutubxona va o'yin sahifalarining matni (nomi, tavsifi, PDF) o'zbekcha: `en` va `uz-Cyrl`
 * nusxalari deyarli takror, Google ularni "Crawled, not indexed" qoldiradi va crawl byudjetini yeydi.
 * Sitemap'ga faqat `uz` va `ru` kiradi; sahifalar o'zi va `<head>` dagi hreflang o'zgarmaydi.
 */
const CONTENT_LOCALES: readonly Locale[] = ["uz", "ru"];

/**
 * Har sahifa barcha tillarda; har til yozuvida boshqa tillar va `x-default` (asosiy til — o'zbekcha)
 * `alternates` sifatida (sahifa `<head>` idagi hreflang bilan bir xil).
 */
function localized({ path, lastModified, priority, only }: Entry): MetadataRoute.Sitemap {
  const languages: Record<string, string> = Object.fromEntries(
    locales.map((locale) => [locale, absoluteUrl(SITE_URL, locale, path)]),
  );
  languages["x-default"] = absoluteUrl(SITE_URL, defaultLocale, path);
  return (only ?? locales).map((locale) => ({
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
    // Sinf sahifasi yo'q — kanonik manzil katalog filtri (`/textbooks?sinf=N`).
    ...GRADES.filter((grade) => gradesWithBooks.has(grade)).map((grade) => ({
      path: gradePath(grade),
      priority: 0.8,
    })),
    // Backend ro'yxati faqat nashr qilinganlarni beradi; yashirin kitob baribir kirmasin.
    ...visibleBooks.map((book) => ({
      path: pdfBookPath(book),
      lastModified: book.published_at ?? undefined,
      priority: 0.7,
      only: CONTENT_LOCALES,
    })),
    // Kutubxona kitoblari (faqat nashr qilinganlar); lastModified — yaratilgan sana.
    ...libraryBooks.map((book) => ({
      path: libraryBookPath(book.slug),
      lastModified: book.created_at,
      priority: 0.6,
      only: CONTENT_LOCALES,
    })),
    // O'yin mavzulari (faqat o'ynasa bo'ladiganlar — API shularni beradi).
    ...gameTopics.map((topic) => ({
      path: gameTopicPath(topic.slug),
      priority: 0.6,
      only: CONTENT_LOCALES,
    })),
  ];
  return entries.flatMap(localized);
}

import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import type { BookDetail } from "@/lib/books/api";
import type { GameTopic } from "@/lib/games/api";
import type { PdfBook, PdfBookDetail } from "@/lib/pdf-books/api";
import { gameTopicPath, gradePath, libraryBookPath, pdfBookPath, ROUTES } from "@/lib/utils/routes";

export interface Crumb {
  name: string;
  /** Tilsiz yo'l (`/darsliklar/9`); oxirgi element uchun ham beriladi. */
  path: string;
}

/** Tilga mos to'liq URL. */
export function absoluteUrl(site: string, locale: Locale, path: string): string {
  return `${site.replace(/\/+$/, "")}/${locale}${path === "/" ? "" : path}`;
}

export function breadcrumbList(site: string, locale: Locale, crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(site, locale, crumb.path),
    })),
  };
}

export function bookItemList(site: string, locale: Locale, name: string, books: PdfBook[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: books.length,
    itemListElement: books.map((book, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: getLocalized(book.title, locale),
      url: absoluteUrl(site, locale, pdfBookPath(book)),
    })),
  };
}

/** `Book` (o'quv qo'llanma) — faqat haqiqiy maydonlar; tavsif/rasm bo'sh bo'lsa yozilmaydi. */
export function bookJsonLd(
  site: string,
  locale: Locale,
  book: PdfBookDetail,
  subjectTitle: string,
  image?: string | null,
) {
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: getLocalized(book.title, locale),
    url: absoluteUrl(site, locale, pdfBookPath(book)),
    inLanguage: book.language ?? "uz",
    bookFormat: "https://schema.org/EBook",
    numberOfPages: book.page_count,
    educationalLevel: String(book.grade),
    about: subjectTitle,
    isAccessibleForFree: true,
    learningResourceType: "Textbook",
    audience: STUDENT_AUDIENCE,
    publisher: { "@id": organizationId(site) },
    mainEntityOfPage: absoluteUrl(site, locale, pdfBookPath(book)),
    ...(book.description ? { description: book.description } : {}),
    ...(book.published_at ? { datePublished: book.published_at } : {}),
    ...(image ? { image } : {}),
    isPartOf: { "@type": "CollectionPage", url: absoluteUrl(site, locale, gradePath(book.grade)) },
  };
}

const organizationId = (site: string) => `${site.replace(/\/+$/, "")}/#organization`;

/** O'quvchi va o'qituvchi — maktab ta'limi auditoriyasi. */
const STUDENT_AUDIENCE = {
  "@type": "EducationalAudience",
  educationalRole: ["student", "teacher"],
} as const;

/**
 * O'yin mavzusi (`LearningResource`): darslik mavzusi bo'yicha interaktiv viktorina-o'yin.
 * Darslik mavzusi bo'lsa `isPartOf` — darslik sahifasi (`textbookPath` beriladi).
 */
export function gameTopicJsonLd(
  site: string,
  locale: Locale,
  topic: GameTopic,
  {
    description,
    subject,
    textbookPath,
  }: {
    description: string;
    subject: string | null;
    textbookPath: string | null;
  },
) {
  const url = absoluteUrl(site, locale, gameTopicPath(topic.slug));
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: topic.title,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: "uz",
    learningResourceType: ["Game", "Quiz"],
    interactivityType: "active",
    educationalUse: ["practice", "assessment"],
    educationalLevel: String(topic.grade),
    teaches: topic.title,
    isAccessibleForFree: true,
    audience: STUDENT_AUDIENCE,
    publisher: { "@id": organizationId(site) },
    ...(subject ? { about: { "@type": "Thing", name: subject } } : {}),
    ...(textbookPath
      ? { isPartOf: { "@type": "Book", url: absoluteUrl(site, locale, textbookPath) } }
      : {}),
  };
}

/** Tashkilot: logo — sayt ikonkasi (kvadrat PNG). */
export function organizationJsonLd(site: string, name: string, description: string) {
  const root = site.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${root}/#organization`,
    name,
    url: root,
    description,
    logo: `${root}/icon-512.png`,
  };
}

/** Sayt + qidiruv oynasi (sitelinks search box): qidiruv `/darsliklar?q=` ga olib boradi. */
export function websiteJsonLd(site: string, locale: Locale, name: string) {
  const root = site.replace(/\/+$/, "");
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${root}/#website`,
    name,
    url: absoluteUrl(site, locale, ROUTES.home),
    inLanguage: locale === "uz-Cyrl" ? "uz-Cyrl" : locale,
    publisher: { "@id": `${root}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl(site, locale, ROUTES.textbooks)}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/** Kutubxona kitobi (`Book`): faqat haqiqiy maydonlar; muallif/tavsif/rasm bo'sh bo'lsa yozilmaydi. */
export function libraryBookJsonLd(site: string, locale: Locale, book: BookDetail) {
  return {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    url: absoluteUrl(site, locale, libraryBookPath(book.slug)),
    inLanguage: book.language,
    bookFormat: "https://schema.org/EBook",
    numberOfPages: book.page_count,
    isAccessibleForFree: true,
    genre: getLocalized(book.book_type.name, locale),
    ...(book.author ? { author: { "@type": "Person", name: book.author } } : {}),
    ...(book.grade_level ? { educationalLevel: String(book.grade_level) } : {}),
    ...(book.description ? { description: book.description } : {}),
    ...(book.cover ? { image: book.cover } : {}),
    datePublished: book.created_at,
    isPartOf: { "@type": "CollectionPage", url: absoluteUrl(site, locale, ROUTES.books) },
  };
}

/** `<script type="application/ld+json">` ichiga xavfsiz: `<` belgisi qochiriladi. */
export const serializeJsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, () => "\\" + "u003c");

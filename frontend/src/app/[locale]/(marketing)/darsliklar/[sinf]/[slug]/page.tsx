import { Suspense } from "react";
import { BookPageContent } from "@/components/pdf/book/BookPageContent";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { BookPageSkeleton } from "@/components/book/BookPageSkeleton";
import {} from "@/components/pdf/book/BookSections";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { buildMetadata, splitKeywords } from "@/lib/seo/metadata";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { formatBytes } from "@/lib/utils/bytes";
import { getBookBySlug } from "@/lib/pdf-books/server";
import { pdfBookPath } from "@/lib/utils/routes";

/**
 * Kitoblar bazada (build vaqtida noma'lum): bitta namuna yo'l oldindan quriladi (prerender uchun
 * parametr kerak), haqiqiy kitoblar birinchi so'rovda quriladi va keshlanadi. Mavjud bo'lmagan
 * kitob uchun 404/308 holatini `proxy.ts` beradi (sahifa kontenti streaming bilan keladi).
 */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, sinf: "9", slug: "namuna" }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/darsliklar/[sinf]/[slug]">): Promise<Metadata> {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  if (parseGradeParam(sinf) === null) notFound();
  const book = await getBookBySlug(slug);
  if (!book) notFound();
  const t = await getTranslations({ locale, namespace: "pdfBooks.page.meta" });
  const title = getLocalized(book.title, locale);
  const pageTitle = t("title", { title, grade: book.grade });
  const subject = getLocalized(book.subject_title, locale);
  // Tavsif doim sinf/fan/PDF kalit so'zlari bilan boshlanadi; darslikning o'z tavsifi bo'lsa — ortidan.
  const own = book.description.trim();
  const description = own
    ? `${t("descriptionPrefix", { grade: book.grade, subject })} ${own}`
    : t("description", {
        title,
        grade: book.grade,
        subject,
        size: formatBytes(book.size_bytes),
        pages: book.page_count,
      });
  // OG rasm: 600px muqova (3:4); muqova yo'q bo'lsa saytning umumiy rasmi.
  const cover = book.cover_large ?? book.cover;
  const tm = await getTranslations({ locale, namespace: "meta" });
  const metadata = buildMetadata({
    locale,
    path: pdfBookPath(book),
    title: pageTitle,
    description,
    type: "book",
    keywords: [
      title,
      subject,
      t("keyword", { grade: book.grade, subject }),
      ...splitKeywords(tm("keywords")),
    ],
    ...(cover ? { image: { url: cover, width: 600, height: 800, alt: title } } : {}),
  });
  return book.unverified ? { ...metadata, robots: { index: false, follow: true } } : metadata;
}

type Props = PageProps<"/[locale]/darsliklar/[sinf]/[slug]">;

/** `params` faqat `<Suspense>` ichidagi `BookPageContent` da o'qiladi (App Shell bitta kitobga bog'lanmasin). */
export default function BookPage({ params }: Props) {
  return (
    <Suspense fallback={<BookPageSkeleton />}>
      <BookPageContent params={params} />
    </Suspense>
  );
}

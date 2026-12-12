import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookMapView } from "@/components/book-map/BookMapView";
import { PageSkeleton } from "@/components/layout/PageSkeleton";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { getBookBySlug } from "@/lib/pdf-books/server";
import { NOINDEX } from "@/lib/seo/metadata";
import { bookMapPath, pdfBookPath } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/darsliklar/[sinf]/[slug]/xarita">;

/** Kitoblar bazada: bitta namuna yo'l oldindan quriladi (prerender uchun), qolgani so'rovda. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, sinf: "9", slug: "namuna" }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const [t, book] = await Promise.all([
    getTranslations({ locale, namespace: "bookMap" }),
    getBookBySlug(slug),
  ]);
  // Indekslanadigan sahifa — kitob sahifasi.
  return {
    title: book ? t("metaTitle", { book: getLocalized(book.title, locale) }) : t("switch.map"),
    robots: NOINDEX,
  };
}

export default function BookMapPage({ params }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MapContent params={params} />
    </Suspense>
  );
}

async function MapContent({ params }: Pick<Props, "params">) {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const grade = parseGradeParam(sinf);
  if (grade === null) notFound();
  setRequestLocale(locale);

  const book = await getBookBySlug(slug);
  if (!book) notFound();
  if (book.grade !== grade) permanentRedirect(`/${locale}${bookMapPath(book)}`);
  // Xarita o'chiq: vaqtinchalik yo'naltirish — keyin yoqilsa brauzer eslab qolmasin.
  if (!book.has_map) redirect(`/${locale}${pdfBookPath(book)}`);

  return (
    <BookMapView
      chapters={book.chapters}
      book={{
        id: book.id,
        grade: book.grade,
        slug: book.slug,
        title: getLocalized(book.title, locale),
        subjectGroup: book.subject_group,
        pageCount: book.page_count,
      }}
    />
  );
}

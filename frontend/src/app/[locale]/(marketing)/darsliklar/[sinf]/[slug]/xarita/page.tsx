import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookMapView } from "@/components/book-map/BookMapView";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { getBookBySlug } from "@/lib/pdf-books/server";
import { NOINDEX } from "@/lib/seo/metadata";
import { buildBookContents } from "@/lib/pdf/book-contents";
import { bookMapPath, gradePath, pdfBookPath, ROUTES, textbooksOf } from "@/lib/utils/routes";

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

/** `<Suspense>`siz: oqimda `redirect` `Location` sarlavhasini ikki marta yozib, manzilni buzadi. */
export default async function BookMapPage({ params }: Props) {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const grade = parseGradeParam(sinf);
  if (grade === null) notFound();
  setRequestLocale(locale);

  const book = await getBookBySlug(slug);
  if (!book) notFound();
  if (book.grade !== grade) permanentRedirect(`/${locale}${bookMapPath(book)}`);
  // Mundarijasi yo'q kitobda xarita yo'q. Vaqtinchalik: keyin qo'shilsa brauzer eslab qolmasin.
  if (!book.chapters?.length) redirect(`/${locale}${pdfBookPath(book)}`);

  const [tn, ts, tm] = await Promise.all([
    getTranslations({ locale, namespace: "nav" }),
    getTranslations({ locale, namespace: "site" }),
    getTranslations({ locale, namespace: "bookMap" }),
  ]);
  const title = getLocalized(book.title, locale);

  return (
    <BookMapView
      chapters={book.chapters}
      contents={buildBookContents(book.chapters, book.page_count)}
      breadcrumbs={[
        { label: tn("home"), href: ROUTES.home },
        { label: tn("textbooks"), href: textbooksOf("marketing") },
        { label: ts("gradeLabel", { grade }), href: gradePath(grade) },
        { label: title, href: pdfBookPath(book) },
        { label: tm("switch.map") },
      ]}
      book={{
        id: book.id,
        grade: book.grade,
        slug: book.slug,
        title,
        subjectGroup: book.subject_group,
        pageCount: book.page_count,
      }}
    />
  );
}

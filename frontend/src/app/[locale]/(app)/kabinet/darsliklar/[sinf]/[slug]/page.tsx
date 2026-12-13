import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TopicMap } from "@/components/book-map/TopicMap";
import { PAGE_STACK } from "@/components/layout/containers";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { getBookBySlug } from "@/lib/pdf-books/server";
import { pdfBookPath, ROUTES } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/kabinet/darsliklar/[sinf]/[slug]">;

/** Kitoblar bazada: bitta namuna yo'l oldindan quriladi, qolganlari so'rov vaqtida. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, sinf: "9", slug: "namuna" }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale) || parseGradeParam(sinf) === null) notFound();
  const book = await getBookBySlug(slug);
  if (!book) notFound();
  return { title: getLocalized(book.title, locale), robots: { index: false, follow: false } };
}

/** O'quvchi paneli: tanlangan darslikning mundarijasi — mavzular xaritasi. */
export default async function Page({ params }: Props) {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const grade = parseGradeParam(sinf);
  if (grade === null) notFound();
  setRequestLocale(locale);

  const book = await getBookBySlug(slug);
  if (!book) notFound();
  if (book.grade !== grade) permanentRedirect(`/${locale}${pdfBookPath(book, "kabinet")}`);

  const [tn, tm] = await Promise.all([
    getTranslations({ locale, namespace: "cabinet.nav" }),
    getTranslations({ locale, namespace: "studentMap" }),
  ]);

  const breadcrumbs = [
    { label: tn("textbooks"), href: ROUTES.cabinetTextbooks },
    { label: getLocalized(book.title, locale) },
  ];
  return book.chapters.length > 0 ? (
    <TopicMap book={book} breadcrumbs={breadcrumbs} />
  ) : (
    <div className={PAGE_STACK}>
      <Breadcrumbs items={breadcrumbs} />
      <p className="text-muted text-sm">{tm("noContents")}</p>
    </div>
  );
}

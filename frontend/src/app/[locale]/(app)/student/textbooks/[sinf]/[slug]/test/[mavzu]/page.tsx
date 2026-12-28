import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { QuizView } from "@/components/quiz/QuizView";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { flattenToc } from "@/lib/pdf/toc";
import { getBookBySlug } from "@/lib/pdf-books/server";
import { pdfBookPath, ROUTES } from "@/lib/utils/routes";

type Props = PageProps<"/[locale]/student/textbooks/[sinf]/[slug]/test/[mavzu]">;

/** Kitoblar bazada: bitta namuna yo'l oldindan quriladi, qolganlari so'rov vaqtida. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, sinf: "9", slug: "namuna", mavzu: "namuna" }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "quiz" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** O'quvchi paneli: mavzu testi (mehmonni `proxy.ts` kirishga yuboradi va shu yerga qaytaradi). */
export default async function Page({ params }: Props) {
  const { locale, sinf, slug, mavzu } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const grade = parseGradeParam(sinf);
  if (grade === null) notFound();
  setRequestLocale(locale);

  const book = await getBookBySlug(slug);
  if (!book || book.grade !== grade) notFound();
  const topic = flattenToc(book.chapters).find((item) => item.id === mavzu);
  if (!topic) notFound();

  const tn = await getTranslations({ locale, namespace: "cabinet.nav" });
  const mapHref = pdfBookPath(book, "kabinet");
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Breadcrumbs
        items={[
          { label: tn("textbooks"), href: ROUTES.cabinetTextbooks },
          { label: getLocalized(book.title, locale), href: mapHref },
          { label: topic.title },
        ]}
      />
      <h1 className="text-ds-ink text-xl font-medium break-words">{topic.title}</h1>
      <QuizView chapterId={topic.id} grade={book.grade} subject={book.subject} backHref={mapHref} />
    </div>
  );
}

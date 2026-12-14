import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { BookPageSkeleton } from "@/components/book/BookPageSkeleton";
import { BookPageContent } from "@/components/pdf/book/BookPageContent";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { getBookBySlug } from "@/lib/pdf-books/server";

type Props = PageProps<"/[locale]/teacher/textbooks/[sinf]/[slug]">;

/** Kitoblar bazada: bitta namuna yo'l oldindan quriladi, qolganlari so'rov vaqtida. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale, sinf: "9", slug: "namuna" }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, sinf, slug } = await params;
  if (!hasLocale(routing.locales, locale) || parseGradeParam(sinf) === null) notFound();
  const book = await getBookBySlug(slug);
  if (!book) notFound();
  return {
    title: getLocalized(book.title, locale),
    robots: { index: false, follow: false },
  };
}

/** Ustoz paneli ichidagi kitob sahifasi: havolalar `/teacher/textbooks` da qoladi. */
export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<BookPageSkeleton />}>
      <BookPageContent params={params} base="ustoz" />
    </Suspense>
  );
}

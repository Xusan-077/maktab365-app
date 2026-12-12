import { Suspense } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { BookHero } from "@/components/book/BookHero";
import { ViewSwitch } from "@/components/book-map/ViewSwitch";
import { BookSaveButton } from "@/components/book/BookSaveButton";
import { JsonLd } from "@/components/pdf/JsonLd";
import { Reveal } from "@/components/ui/reveal";
import { RecordRecentBook } from "@/components/pdf/RecordRecentBook";
import { BookActions, BookActionsFallback } from "@/components/pdf/book/BookActions";
import { OfflineButton } from "@/components/pdf/OfflineButton";
import { BookStickyBar, BookStickyBarFallback } from "@/components/book/BookStickyBar";
import { BookGames } from "@/components/pdf/book/BookGames";
import { BookPreview } from "@/components/pdf/book/BookPreview";
import { BookContents } from "@/components/pdf/book/contents/BookContents";
import { ChapterMastery } from "@/components/pdf/book/contents/ChapterMastery";
import { ContentsResumeCard } from "@/components/pdf/book/contents/ContentsResumeCard";
import {
  OtherGrades,
  SameGradeList,
  sectionHeading,
  SimilarBooks,
} from "@/components/pdf/book/BookSections";
import { ReportErrorLink } from "@/components/support/ReportErrorLink";
import { getLocalized } from "@/lib/i18n/localized";
import { routing } from "@/lib/i18n/routing";
import { SITE_URL } from "@/lib/i18n/seo";
import { buildBookContents } from "@/lib/pdf/book-contents";
import { parseGradeParam } from "@/lib/pdf/grade-groups";
import { toRecent } from "@/lib/pdf/recent";
import { getBookBySlug, getGradeBooks, getSubjectBooks } from "@/lib/pdf-books/server";
import { getTextbookGameTopics } from "@/lib/games/server";
import { bookJsonLd, breadcrumbList } from "@/lib/seo/jsonld";
import {
  baseHome,
  gradePath,
  pdfBookPath,
  ROUTES,
  textbooksOf,
  type AppBase,
} from "@/lib/utils/routes";

export async function BookPageContent({
  params,
  base = "marketing",
}: {
  params: Promise<{ locale: string; sinf: string; slug: string }>;
  /** `ustoz` — panel ichidagi sahifa: havollar `/ustoz/darsliklar` da qoladi, SEO yo'q. */
  base?: AppBase;
}) {
  const { locale, sinf, slug } = await params;
  const panel = base !== "marketing";
  if (!hasLocale(routing.locales, locale)) notFound();
  const grade = parseGradeParam(sinf);
  if (grade === null) notFound();
  setRequestLocale(locale);

  const book = await getBookBySlug(slug);
  if (!book) notFound();
  // Kitob boshqa sinfga ko'chirilgan bo'lsa (slug barqaror): to'g'ri manzilga doimiy yo'naltiriladi.
  if (book.grade !== grade) permanentRedirect(`/${locale}${pdfBookPath(book, base)}`);

  const [t, tn, gradeBooks, subjectBooks, gameTopics] = await Promise.all([
    getTranslations({ locale, namespace: "pdfBooks.page" }),
    getTranslations({ locale, namespace: "nav" }),
    getGradeBooks(grade),
    getSubjectBooks(book.subject),
    // O'yinlar backend'i javob bermasa ham kitob sahifasi chiqsin (blok shunchaki ko'rinmaydi).
    getTextbookGameTopics({ slug: book.slug, grade: book.grade, subject: book.subject }).catch(
      () => [],
    ),
  ]);
  const title = getLocalized(book.title, locale);
  const subjectTitle = getLocalized(book.subject_title, locale);
  const gradeLabel = (await getTranslations({ locale, namespace: "site" }))("gradeLabel", {
    grade,
  });
  // Mundarija tuzilmasi serverda (statik); o'qish holati klient komponentlarida qoplanadi.
  const contents = buildBookContents(book.chapters ?? [], book.page_count);
  const bookRef = { grade: book.grade, slug: book.slug };

  return (
    <>
      {!book.unverified && <RecordRecentBook book={toRecent(book)} />}

      {!panel && book.chapters.length > 0 && (
        <div className="flex justify-center px-4 pt-6">
          <ViewSwitch book={bookRef} active="book" />
        </div>
      )}

      <BookHero
        book={book}
        base={base}
        breadcrumbs={[
          { label: tn("home"), href: baseHome(base) },
          { label: tn("textbooks"), href: textbooksOf(base) },
          { label: gradeLabel, href: gradePath(grade, base) },
          { label: title },
        ]}
        actions={
          <div className="flex flex-col gap-3">
            {/* useQuery (progress, saqlanganlar) Suspense talab qiladi; fallback — oddiy "O'qish" havolasi. */}
            <Suspense fallback={<BookActionsFallback grade={book.grade} slug={book.slug} />}>
              <BookActions
                id={book.id}
                grade={book.grade}
                slug={book.slug}
                title={title}
                pageCount={book.page_count}
              >
                <BookSaveButton bookId={book.id} />
              </BookActions>
            </Suspense>
            <OfflineButton
              book={{
                id: book.id,
                slug: book.slug,
                grade: book.grade,
                title: book.title,
                sizeBytes: book.size_bytes,
              }}
            />
          </div>
        }
      />

      <div
        className={
          base === "marketing"
            ? "max-w-site mx-auto flex w-full flex-col gap-12 px-4 py-12 sm:px-8 lg:gap-16 lg:py-20"
            : "flex w-full flex-col gap-12"
        }
      >
        {/* ≥1024px: ikki ustun (asosiy + 368px o'ng ustun), kichikda bitta ustun. */}
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_368px] lg:gap-8">
          <div className="flex min-w-0 flex-col gap-10">
            {book.description.trim() && (
              <Reveal>
                <section aria-labelledby="book-description" className="flex flex-col gap-3">
                  <h2 id="book-description" className={sectionHeading}>
                    {t("description")}
                  </h2>
                  <p className="text-muted max-w-prose whitespace-pre-line">{book.description}</p>
                </section>
              </Reveal>
            )}
            <Reveal className="flex flex-col gap-6">
              {/* Mobilda "Davom ettirish" mundarija tepasida; desktop'da o'ng ustunda. */}
              <ContentsResumeCard
                bookId={book.id}
                book={bookRef}
                contents={contents}
                className="lg:hidden"
              />
              <BookContents bookId={book.id} book={bookRef} contents={contents} />
            </Reveal>
            <Reveal>
              <BookGames topics={gameTopics} grade={book.grade} subject={book.subject} />
            </Reveal>
          </div>
          {/* O'ng ustun ekranda qoladi; juda baland bo'lsa ichida suriladi. */}
          <aside
            data-testid="book-aside"
            className="flex min-w-0 flex-col gap-6 self-start lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto"
          >
            <ContentsResumeCard
              bookId={book.id}
              book={bookRef}
              contents={contents}
              className="hidden lg:flex"
            />
            <ChapterMastery bookId={book.id} contents={contents} />
            <ReportErrorLink topicId={book.id} card />
            <div className="hidden md:block">
              <SameGradeList current={book} gradeBooks={gradeBooks} base={base} />
            </div>
            <OtherGrades
              current={book}
              subjectBooks={subjectBooks}
              subjectTitle={subjectTitle}
              base={base}
            />
          </aside>
        </div>

        <Reveal>
          <BookPreview bookId={book.id} pageCount={book.page_count} />
        </Reveal>
        {/* Desktop'da shu sinf kitoblari o'ng ustunda; mobilda — kartalar to'ri. */}
        <div className="md:hidden">
          <SimilarBooks current={book} gradeBooks={gradeBooks} base={base} />
        </div>
      </div>

      <Suspense fallback={<BookStickyBarFallback grade={book.grade} slug={book.slug} />}>
        <BookStickyBar
          bookId={book.id}
          grade={book.grade}
          slug={book.slug}
          pageCount={book.page_count}
        />
      </Suspense>

      {!panel && (
        <>
          <JsonLd
            data={breadcrumbList(SITE_URL, locale, [
              { name: tn("home"), path: ROUTES.home },
              { name: tn("textbooks"), path: ROUTES.textbooks },
              { name: gradeLabel, path: gradePath(grade) },
              { name: title, path: pdfBookPath(book) },
            ])}
          />
          <JsonLd
            data={bookJsonLd(SITE_URL, locale, book, subjectTitle, book.cover_large ?? book.cover)}
          />
        </>
      )}
    </>
  );
}

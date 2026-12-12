import { Suspense, type ReactNode } from "react";
import { Reveal } from "@/components/ui/reveal";
import { useLocale, useTranslations } from "next-intl";
import { BookCover } from "@/components/site/BookCover";
import { Breadcrumbs, type BreadcrumbItem } from "@/components/site/Breadcrumbs";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import type { PdfBookDetail } from "@/lib/pdf-books/api";
import { catalogHref, EMPTY_FILTERS } from "@/lib/pdf/catalog-filters";
import { SUBJECT_GROUPS, type SubjectGroup } from "@/lib/pdf/grade-groups";
import { formatBytes } from "@/lib/utils/bytes";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import { textbooksOf, type AppBase } from "@/lib/utils/routes";
import { BookHeroProgress } from "./BookHeroProgress";

const isGroup = (value: string): value is SubjectGroup =>
  (SUBJECT_GROUPS as readonly string[]).includes(value);

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface flex min-w-0 flex-col gap-1 px-3.5 py-3 sm:px-4 sm:py-3.5">
      <dt className="text-faint text-xs">{label}</dt>
      <dd className="text-sm font-medium break-words">{value}</dd>
    </div>
  );
}

/**
 * Kitob sahifasining hero qismi: yo'l, muqova (600px variant), belgilar, nom, faktlar jadvali,
 * o'qish progressi (klientda) va harakatlar (`actions` slot'i).
 */
export function BookHero({
  book,
  breadcrumbs,
  actions,
  base,
}: {
  book: PdfBookDetail;
  breadcrumbs: BreadcrumbItem[];
  actions: ReactNode;
  base?: AppBase;
}) {
  const t = useTranslations("pdfBooks.page");
  const ts = useTranslations("site");
  const locale = useLocale() as Locale;
  const title = getLocalized(book.title, locale);
  const subjectTitle = getLocalized(book.subject_title, locale);
  const group = isGroup(book.subject_group) ? book.subject_group : null;
  const language = (book.language ?? "uz") as "uz" | "ru" | "en";
  const languageLabel = ts.has(`language.${language}`) ? ts(`language.${language}`) : null;
  const panel = base !== undefined && base !== "marketing";
  const added = book.published_at ? formatDate(book.published_at, locale, "date") : null;

  return (
    <section className={cn("border-border", panel ? "rounded-xl border" : "border-b")}>
      <div
        className={cn(
          "flex flex-col gap-7",
          panel ? "p-5 sm:p-8" : "max-w-site mx-auto px-4 pt-8 pb-12 sm:px-8 lg:pb-16",
        )}
      >
        <Breadcrumbs items={breadcrumbs} />
        <div className="flex flex-wrap items-start gap-8 sm:gap-14">
          <Reveal immediate>
            <BookCover
              grade={book.grade}
              title={subjectTitle}
              group={book.subject_group}
              src={book.cover}
              srcSmall={book.cover_small}
              srcLarge={book.cover_large}
              priority
              sizes="(min-width: 640px) 320px, 160px"
              className="shadow-cover w-40 max-w-full sm:w-80"
            />
          </Reveal>
          <Reveal immediate index={1} className="flex min-w-0 flex-[1_1_26rem] flex-col gap-5">
            <div className="flex flex-wrap gap-2">
              {group && (
                <Link
                  href={catalogHref(textbooksOf(base ?? "marketing"), EMPTY_FILTERS, {
                    groups: [group],
                  })}
                  className="border-input-border text-muted hover:text-foreground rounded-pill flex h-8 items-center border px-3 text-xs font-semibold transition-colors"
                >
                  {ts(`groupName.${group}`)}
                </Link>
              )}
              {languageLabel && (
                <span className="border-input-border text-muted rounded-pill flex h-8 items-center border px-3 text-xs font-semibold">
                  {languageLabel}
                </span>
              )}
              <span
                data-testid="book-kind"
                className="border-input-border text-muted rounded-pill flex h-8 items-center border px-3 text-xs font-semibold"
              >
                {ts(`bookKind.${book.kind}`)}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <h1 className="text-4xl leading-[1.08] font-light tracking-[-0.035em] text-balance sm:text-5xl">
                {title}
              </h1>
              <p className="text-muted text-base sm:text-lg">
                {t("subtitle", { grade: book.grade })}
              </p>
            </div>

            {/* Mobilda 2 ustun (6 fakt — 3×2; toq bo'lsa oxirgisi to'liq qator), kengroq ekranda sig'ganicha. */}
            <dl
              data-testid="book-facts"
              className="bg-border border-border grid max-w-[38.75rem] grid-cols-2 gap-px overflow-hidden rounded-2xl border sm:grid-cols-[repeat(auto-fill,minmax(11.25rem,1fr))] max-sm:[&>*:last-child:nth-child(odd)]:col-span-2"
            >
              <Fact
                label={t("passport.grade")}
                value={t("passport.gradeValue", { grade: book.grade })}
              />
              <Fact label={t("passport.subject")} value={subjectTitle} />
              <Fact
                label={t("passport.pages")}
                value={t("passport.pagesValue", { count: book.page_count })}
              />
              {book.size_bytes > 0 && (
                <Fact
                  label={t("passport.size")}
                  value={`${formatBytes(book.size_bytes)} · ${t("badges.pdf")}`}
                />
              )}
              {languageLabel && (
                <Fact label={t("passport.language")} value={t(`passport.languages.${language}`)} />
              )}
              {book.published_year && (
                <Fact label={t("passport.year")} value={String(book.published_year)} />
              )}
              {added && <Fact label={t("passport.added")} value={added} />}
            </dl>

            {/* useQuery (progress) Suspense talab qiladi: prerender paytida bo'sh, brauzerda to'ladi. */}
            <Suspense fallback={null}>
              <BookHeroProgress bookId={book.id} pageCount={book.page_count} />
            </Suspense>
            {actions}
          </Reveal>
        </div>
      </div>
    </section>
  );
}

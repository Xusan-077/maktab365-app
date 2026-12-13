import { useLocale, useTranslations } from "next-intl";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { PdfBook } from "@/lib/pdf-books/api";
import { pdfBookPath, readerPath, type AppBase } from "@/lib/utils/routes";
import { BookCover } from "./BookCover";
import { BookCoverProgress, BookMetaProgress } from "./BookProgress";

export interface BookCardProps {
  book: PdfBook;
  priority?: boolean;
  sizes?: string;
  /** Havola qaysi bazaga (ochiq sayt yoki ustoz paneli) ketadi. */
  base?: AppBase;
  /** Ro'yxatda nomdosh kitob bor — ajratish uchun betlar soni ham ko'rsatiladi. */
  showPages?: boolean;
}

/** Katalog kartasi: muqova (ustida til va nashr yili belgilari) + nom + "9-sinf"; o'qishni boshlagan kitobda progress chizig'i va "45-bet". Butun karta — bitta havola. */
export function BookCard({ book, priority, sizes, base, showPages }: BookCardProps) {
  const t = useTranslations("site");
  const locale = useLocale() as Locale;
  const title = getLocalized(book.title, locale);
  const languageLabel = t.has(`language.${book.language}`) ? t(`language.${book.language}`) : null;
  const meta = [
    t("gradeLabel", { grade: book.grade }),
    showPages && book.page_count > 0 ? t("pageCount", { count: book.page_count }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // Ochiq saytda kitob to'g'ridan-to'g'ri o'qish oynasida (oxirgi o'qilgan betdan); panel ichida — kitob sahifasi.
  const toReader = (base ?? "marketing") === "marketing";

  return (
    <Link
      href={toReader ? readerPath(book) : pdfBookPath(book, base)}
      className="group flex flex-col gap-3 rounded-lg"
      data-testid="pdf-book-card"
    >
      <div className="relative">
        <BookCover
          grade={book.grade}
          title={getLocalized(book.subject_title, locale)}
          group={book.subject_group}
          src={book.cover}
          srcSmall={book.cover_small}
          priority={priority}
          sizes={sizes}
          className="transition-opacity duration-200 group-hover:opacity-90"
        />
        <CoverTags language={languageLabel} year={book.published_year} />
        <BookCoverProgress bookId={book.id} pageCount={book.page_count} />
      </div>
      <span className="flex flex-col gap-1">
        <span className="text-foreground text-sm font-medium">{title}</span>
        <span className="text-muted text-sm">
          {meta}
          <BookMetaProgress bookId={book.id} pageCount={book.page_count} />
        </span>
      </span>
    </Link>
  );
}

const TAG =
  "rounded-pill flex h-6 items-center bg-black/65 px-2 text-[0.6875rem] leading-none font-semibold text-white";

/** Muqova ustida, o'ng tepada: til va nashr yili (bo'lganlari). Generativ muqovaning sinf belgisi chapda. */
function CoverTags({ language, year }: { language: string | null; year: number | null }) {
  const t = useTranslations("site");
  if (!language && !year) return null;
  return (
    <span className="pointer-events-none absolute top-2 right-2 flex max-w-[calc(100%-1rem)] flex-wrap justify-end gap-1">
      {language && <span className={TAG}>{language}</span>}
      {year && (
        <span className={TAG}>
          <span aria-hidden>{year}</span>
          <span className="sr-only">{t("publishedYear", { year })}</span>
        </span>
      )}
    </span>
  );
}

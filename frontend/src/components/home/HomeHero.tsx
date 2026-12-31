import { Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookCover } from "@/components/site/BookCover";
import { buttonVariants } from "@/components/ui/Button";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils/cn";
import { getLocalized } from "@/lib/i18n/localized";
import { getPathname, Link } from "@/lib/i18n/navigation";
import { gradePath, pdfBookPath, ROUTES } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";
import { CurvedWall } from "./CurvedWall";
import { wallOffset, type WallBook } from "./wall";

/** Hero: markazda sarlavha, qidiruv va sinflar; ostida muqovalar devori (kitoblar yuklanmasa — yo'q). */
export function HomeHero({ bookCount, books }: { bookCount: number | null; books: WallBook[] }) {
  const t = useTranslations("home.hero");
  const tw = useTranslations("home.wall");
  const locale = useLocale() as Locale;
  const action = getPathname({ href: ROUTES.textbooks, locale });

  return (
    <section
      aria-labelledby="hero-title"
      className={cn(
        "relative w-full overflow-hidden pt-14 pb-16 sm:pb-20 lg:pt-20 lg:pb-28",
        books.length > 0 && "hero-intro",
      )}
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-4 text-center">
        <h1
          id="hero-title"
          className="text-4xl leading-[1.05] font-medium tracking-[-0.04em] text-balance sm:text-5xl lg:text-6xl"
        >
          {t("title")}
        </h1>
        <p className="text-muted max-w-[34rem] text-base leading-relaxed text-balance sm:text-lg">
          {bookCount ? t("subtitle", { count: bookCount }) : t("subtitleNoCount")}
        </p>
        <form
          role="search"
          action={action}
          method="get"
          className="border-input-border bg-field focus-within:ring-ring/40 flex w-full max-w-[34rem] items-center gap-2.5 rounded-full border py-1.5 pr-1.5 pl-5 shadow-[0_24px_48px_-28px_color-mix(in_srgb,var(--color-primary-600)_45%,transparent)] focus-within:ring-4"
        >
          <label htmlFor="hero-q" className="text-muted flex max-sm:sr-only">
            <Search className="size-5" aria-label={t("searchLabel")} role="img" />
          </label>
          <input
            id="hero-q"
            type="search"
            name="q"
            placeholder={t("searchPlaceholder")}
            className="placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-base outline-none max-[380px]:placeholder:text-sm"
          />
          <button
            type="submit"
            className={buttonVariants({
              size: "lg",
              className: "rounded-full px-6 max-sm:w-12 max-sm:px-0",
            })}
          >
            {/* telefonda faqat ikonka: maydondagi namuna matn to'liq sig'adi */}
            <Search className="size-5 sm:hidden" aria-hidden />
            <span className="max-sm:sr-only">{t("search")}</span>
          </button>
        </form>
        <nav aria-labelledby="hero-grades" className="flex flex-col items-center gap-2.5">
          <span id="hero-grades" className="text-sm font-semibold">
            {t("gradesLabel")}
          </span>
          {/* telefonda qatorga 6 ta (44px + 8px oraliq): 11 ta sinf 2 qator */}
          <ul className="flex max-w-[19rem] flex-wrap items-center justify-center gap-2 sm:max-w-none">
            {GRADES.map((grade) => (
              <li key={grade}>
                <Link
                  href={gradePath(grade)}
                  prefetch={false}
                  aria-label={t("grade", { grade })}
                  className="border-primary-600 bg-field hover:bg-primary-600 focus-visible:ring-ring/40 flex size-11 items-center justify-center rounded-full border text-base font-semibold tabular-nums transition-colors hover:text-white focus-visible:ring-4 focus-visible:outline-none"
                >
                  {grade}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {books.length > 0 && (
        <div className="hero-wall-slot">
          <CurvedWall
            entrance
            label={tw("label")}
            data-testid="cover-wall"
            className="h-[calc(var(--card)*3.0)] [--card:6.5rem] sm:[--card:8rem] lg:[--card:9.5rem]"
            items={books.map((book, index) => {
              const subject = getLocalized(book.subjectTitle, locale);
              const repeated = books.findIndex((item) => item.id === book.id) !== index;
              return (
                <Link
                  key={book.id}
                  href={pdfBookPath(book)}
                  prefetch={false}
                  aria-hidden={repeated || undefined}
                  tabIndex={repeated ? -1 : undefined}
                  aria-label={tw("open", { title: subject, grade: book.grade })}
                  draggable={false}
                  className="rounded-cover focus-visible:ring-ring/60 block focus-visible:ring-4 focus-visible:outline-none"
                >
                  <BookCover
                    grade={book.grade}
                    title={subject}
                    group={book.group}
                    src={book.cover}
                    srcSmall={book.coverSmall}
                    sizes="(min-width: 1024px) 220px, 180px"
                    priority={Math.abs(wallOffset(index, 0, books.length)) <= 3}
                  />
                </Link>
              );
            })}
          />
        </div>
      )}
    </section>
  );
}

import { Presentation } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BookCover } from "@/components/site/BookCover";
import { GAME_IDS, GAME_KEYS } from "@/lib/games/config";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import type { PdfBook } from "@/lib/pdf-books/api";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

/** Muqovalar yelpig'i: burchak va siljish (chapdan o'ngga). */
const FAN = [
  "-rotate-[9deg] translate-y-3",
  "z-10 -mx-6 -translate-y-1",
  "rotate-[8deg] translate-y-4",
] as const;

const STEPS = ["one", "two", "three"] as const;

/**
 * Bosh sahifa: "Saytda nima qilsa bo'ladi" — darsliklar va o'yinlar ikki panelda, mavzu taqdimotlari
 * tasmasi, so'ng 3 qadam. Bloklar scroll bilan paydo bo'ladi (`.home-reveal`, `globals.css`).
 * Panellar teng emas: darsliklar — asosiy (kengroq), o'yinlar — yonida.
 */
export function HomeOffer({ books, bookCount }: { books: PdfBook[]; bookCount: number | null }) {
  const t = useTranslations("home.offer");
  const th = useTranslations("home.how");
  const tg = useTranslations("games.list");
  const locale = useLocale() as Locale;
  const covers = [...books].sort((a, b) => Number(!!b.cover) - Number(!!a.cover)).slice(0, 3);

  return (
    <section aria-labelledby="offer-title" className="home-reveal flex flex-col gap-8 sm:gap-10">
      <h2
        id="offer-title"
        className="max-w-[40rem] text-[1.875rem] leading-[1.1] font-extrabold tracking-[-0.025em] text-balance sm:text-[2.5rem]"
      >
        {t("title")}
      </h2>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr] lg:gap-5">
        <Link
          href={ROUTES.textbooks}
          data-testid="offer-textbooks"
          className="group bg-brand-soft focus-visible:ring-brand-ring relative flex flex-col gap-6 overflow-hidden rounded-[2rem] p-7 transition-transform duration-200 hover:-translate-y-1 focus-visible:ring-4 focus-visible:outline-none motion-reduce:hover:translate-y-0 sm:p-9 2xl:flex-row 2xl:items-end"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <h3 className="text-foreground text-2xl font-extrabold tracking-[-0.02em] sm:text-[1.75rem]">
              {t("books.title")}
            </h3>
            <p className="text-muted max-w-[26rem] leading-relaxed">{t("books.text")}</p>
            {bookCount !== null && bookCount > 0 && (
              <p className="text-brand-text text-sm font-bold">
                {t("books.count", { count: bookCount })}
              </p>
            )}
            <span className="bg-brand group-hover:bg-brand-hover mt-2 inline-flex h-12 items-center self-start rounded-xl px-5 font-bold text-white transition-colors">
              {t("books.cta")}
            </span>
          </div>
          {covers.length > 0 && (
            <div aria-hidden className="flex shrink-0 justify-center px-6 pt-2 2xl:pt-0">
              {covers.map((book, index) => (
                <div
                  key={book.id}
                  className={cn(
                    "w-[6.5rem] transition-transform duration-300 group-hover:-translate-y-2 motion-reduce:transition-none sm:w-28",
                    FAN[index],
                  )}
                >
                  <BookCover
                    grade={book.grade}
                    title={getLocalized(book.subject_title, locale)}
                    group={book.subject_group}
                    src={book.cover}
                    srcSmall={book.cover_small}
                    sizes="120px"
                  />
                </div>
              ))}
            </div>
          )}
        </Link>

        <Link
          href={ROUTES.games}
          data-game="box"
          data-testid="offer-games"
          className="group focus-visible:ring-game-indigo/40 relative flex flex-col gap-6 overflow-hidden rounded-[2rem] bg-[var(--game-soft)] p-7 transition-transform duration-200 hover:-translate-y-1 focus-visible:ring-4 focus-visible:outline-none motion-reduce:hover:translate-y-0 sm:p-9"
        >
          <div className="flex flex-col gap-3">
            <h3 className="font-game text-foreground text-2xl font-extrabold tracking-[-0.02em] sm:text-[1.75rem]">
              {t("games.title")}
            </h3>
            <p className="text-muted max-w-[26rem] leading-relaxed">{t("games.text")}</p>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {GAME_IDS.map((id, index) => (
              <li
                key={id}
                data-game={GAME_KEYS[id]}
                className="bg-surface flex flex-col items-center gap-1.5 rounded-2xl px-2 pt-3 pb-2.5 shadow-[0_3px_0_var(--game-ring)]"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
                <img
                  src={`/games/covers/${id}.webp`}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  draggable={false}
                  style={{ transitionDelay: `${index * 60}ms` }}
                  className="h-14 w-full object-contain transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 motion-reduce:transition-none sm:h-16"
                />
                <span className="font-game text-center text-xs leading-tight font-extrabold text-[var(--game-ink)]">
                  {tg(`${GAME_KEYS[id]}.name`)}
                </span>
              </li>
            ))}
          </ul>
          <span className="font-game mt-auto inline-flex h-12 items-center self-start rounded-xl bg-[var(--game)] px-5 font-extrabold text-white shadow-[0_4px_0_var(--game-deep)]">
            {t("games.cta")}
          </span>
        </Link>
      </div>

      <div
        data-testid="offer-slides"
        className="border-border flex flex-col gap-6 rounded-[2rem] border-2 border-dashed p-7 sm:flex-row sm:items-center sm:gap-10 sm:p-9"
      >
        <div aria-hidden className="relative h-28 w-44 shrink-0 self-center sm:h-32 sm:w-52">
          <span className="bg-brand-soft absolute inset-x-6 top-0 aspect-video rounded-xl" />
          <span className="bg-brand-soft border-surface absolute inset-x-3 top-3 aspect-video rounded-xl border-2" />
          <span className="bg-brand border-surface absolute inset-x-0 top-6 flex aspect-video flex-col justify-end gap-1.5 rounded-xl border-2 p-3">
            <span className="h-2 w-3/5 rounded-full bg-white/90" />
            <span className="h-1.5 w-4/5 rounded-full bg-white/50" />
            <span className="h-1.5 w-2/5 rounded-full bg-white/50" />
          </span>
          <Presentation className="text-brand bg-surface absolute -top-2 -right-2 size-10 rounded-xl p-2 shadow-md" />
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-foreground text-2xl font-extrabold tracking-[-0.02em]">
            {t("slides.title")}
          </h3>
          <p className="text-muted max-w-[36rem] leading-relaxed">{t("slides.text")}</p>
        </div>
      </div>

      <div className="flex flex-col gap-5">
        <h3 className="text-xl font-extrabold tracking-[-0.01em]">{th("title")}</h3>
        <ol className="grid gap-6 sm:grid-cols-3 sm:gap-8">
          {STEPS.map((step, index) => (
            <li key={step} className="border-border flex gap-4 border-t-2 pt-5">
              <span
                aria-hidden
                className="text-brand-text text-[2rem] leading-none font-extrabold tabular-nums"
              >
                {index + 1}
              </span>
              <span className="flex flex-col gap-1">
                <span className="font-bold">{th(`steps.${step}.title`)}</span>
                <span className="text-muted text-sm leading-relaxed">
                  {th(`steps.${step}.text`)}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

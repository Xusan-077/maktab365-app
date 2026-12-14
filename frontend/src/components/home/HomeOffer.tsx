import { ClipboardCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { TeacherOnly } from "@/components/games/TeacherOnly";
import { BookCover } from "@/components/site/BookCover";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/Section";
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

const featureCard =
  "border-border bg-surface hover:bg-subtle focus-visible:ring-ring/40 group relative flex h-full flex-col gap-6 overflow-hidden rounded-2xl border p-7 transition-colors focus-visible:ring-4 focus-visible:outline-none sm:p-9";

/**
 * Bosh sahifa: «Saytda nima qilsa bo'ladi» — darsliklar va o'yinlar ikki kartada, mavzu testi,
 * so'ng 3 qadam. Hamma blok `Reveal` bilan paydo bo'ladi; kartalar tekis (gradientsiz).
 */
export function HomeOffer({ books, bookCount }: { books: PdfBook[]; bookCount: number | null }) {
  const t = useTranslations("home.offer");
  const th = useTranslations("home.how");
  const tg = useTranslations("games.list");
  const locale = useLocale() as Locale;
  const covers = [...books].sort((a, b) => Number(!!b.cover) - Number(!!a.cover)).slice(0, 3);

  return (
    <Section id="offer" title={t("title")}>
      <div className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-6 lg:has-[>:nth-child(2)]:grid-cols-[1.25fr_1fr]">
          <Reveal className="h-full min-w-0">
            <Link href={ROUTES.textbooks} data-testid="offer-textbooks" className={featureCard}>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <h3 className="text-xl font-medium tracking-tight sm:text-2xl">
                  {t("books.title")}
                </h3>
                <p className="text-muted max-w-[26rem] text-sm leading-relaxed">
                  {t("books.text")}
                </p>
                {bookCount !== null && bookCount > 0 && (
                  <p className="text-link text-xs font-semibold">
                    {t("books.count", { count: bookCount })}
                  </p>
                )}
                <span className={buttonVariants({ className: "mt-2 self-start" })} aria-hidden>
                  {t("books.cta")}
                </span>
              </div>
              {covers.length > 0 && (
                <div aria-hidden className="flex justify-center px-6 pt-2">
                  {covers.map((book, index) => (
                    <div key={book.id} className={cn("w-[6.5rem] sm:w-28", FAN[index])}>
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
          </Reveal>

          <TeacherOnly>
            <Reveal index={1} className="h-full min-w-0">
              <Link
                href={ROUTES.games}
                data-game="box"
                data-testid="offer-games"
                className={featureCard}
              >
                <div className="flex flex-col gap-3">
                  <h3 className="text-xl font-medium tracking-tight sm:text-2xl">
                    {t("games.title")}
                  </h3>
                  <p className="text-muted max-w-[26rem] text-sm leading-relaxed">
                    {t("games.text")}
                  </p>
                </div>
                <ul className="grid grid-cols-3 gap-2">
                  {GAME_IDS.map((id) => (
                    <li
                      key={id}
                      data-game={GAME_KEYS[id]}
                      className="border-border bg-subtle flex flex-col items-center gap-1.5 rounded-lg border px-2 pt-3 pb-2.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
                      <img
                        src={`/games/covers/${id}.webp`}
                        alt=""
                        aria-hidden
                        loading="lazy"
                        draggable={false}
                        className="h-14 w-full object-contain sm:h-16"
                      />
                      <span className="text-center text-xs leading-tight font-medium">
                        {tg(`${GAME_KEYS[id]}.name`)}
                      </span>
                    </li>
                  ))}
                </ul>
                <span className={buttonVariants({ className: "mt-auto self-start" })} aria-hidden>
                  {t("games.cta")}
                </span>
              </Link>
            </Reveal>
          </TeacherOnly>
        </div>

        <Reveal
          data-testid="offer-test"
          className="border-border flex flex-col gap-6 rounded-2xl border border-dashed p-7 sm:flex-row sm:items-center sm:gap-10 sm:p-9"
        >
          <div
            aria-hidden
            className="bg-subtle border-border flex size-16 shrink-0 items-center justify-center rounded-lg border"
          >
            <ClipboardCheck className="text-link size-7" />
          </div>
          <div className="flex flex-col gap-2">
            <h3 className="text-xl font-medium tracking-tight sm:text-2xl">{t("test.title")}</h3>
            <p className="text-muted max-w-[36rem] text-sm leading-relaxed">{t("test.text")}</p>
          </div>
        </Reveal>

        <div className="flex flex-col gap-6 pt-8 lg:pt-12">
          <Reveal>
            <h3 className="text-xl font-medium tracking-tight sm:text-2xl">{th("title")}</h3>
          </Reveal>
          <div role="list" className="grid gap-6 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <Reveal
                key={step}
                index={index}
                role="listitem"
                className="border-border flex gap-4 border-t pt-5"
              >
                <>
                  <span
                    aria-hidden
                    className="text-muted text-3xl leading-none font-light tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-sm font-medium">{th(`steps.${step}.title`)}</span>
                    <span className="text-muted text-sm leading-relaxed">
                      {th(`steps.${step}.text`)}
                    </span>
                  </span>
                </>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}

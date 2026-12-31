import { useTranslations } from "next-intl";
import { BookCard } from "@/components/site/BookCard";
import { BookCardSkeleton } from "@/components/site/BookCardSkeleton";
import { GroupCard } from "@/components/site/GroupCard";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Section, sectionLinkClass } from "@/components/ui/Section";
import { TELEGRAM_BOT_USERNAME } from "@/lib/auth/config";
import { Link } from "@/lib/i18n/navigation";
import type { PdfBook, PdfSubject } from "@/lib/pdf-books/api";
import { cn } from "@/lib/utils/cn";
import { GROUP_URL, groupSubjects, SUBJECT_GROUPS } from "@/lib/pdf/grade-groups";
import { ROUTES } from "@/lib/utils/routes";
import { curveOffset } from "./curve";

const booksGrid =
  "grid grid-cols-2 gap-x-5 gap-y-6 min-[560px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";

/** "Fan yo'nalishlari": 5 guruh; har birida kitobi bor haqiqiy fanlar (nomlari va soni) API'dan. */
export function GroupsSection({ subjects }: { subjects: PdfSubject[] | null }) {
  const t = useTranslations("home.groups");
  return (
    <Section
      id="home-groups"
      centered
      title={t("title")}
      action={
        <Link href={ROUTES.textbooks} className={sectionLinkClass}>
          {t("all")}
        </Link>
      }
    >
      <div className="fan grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:pb-10">
        {SUBJECT_GROUPS.map((group, index) => (
          <div key={group} style={curveOffset(index, SUBJECT_GROUPS.length)} className="flex">
            <GroupCard
              group={group}
              subjects={subjects ? groupSubjects(subjects, group) : null}
              href={`${ROUTES.textbooks}?guruh=${GROUP_URL[group]}`}
              className="w-full"
            />
          </div>
        ))}
      </div>
    </Section>
  );
}

/** "Yangi qo'shilgan darsliklar": 6 ta karta; yuklanmagan bo'lsa xato, bo'sh bo'lsa bo'sh holat. */
export function LatestSection({ books }: { books: PdfBook[] | null }) {
  const t = useTranslations("home.latest");
  return (
    <Section
      id="home-latest"
      centered
      title={t("title")}
      action={
        <Link href={ROUTES.textbooks} className={sectionLinkClass}>
          {t("all")}
        </Link>
      }
    >
      {books === null ? (
        <p role="alert" className="text-muted text-sm">
          {t("error")}
        </p>
      ) : books.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <div className={cn(booksGrid, "fan lg:pb-16")}>
          {books.map((book, index) => (
            <div key={book.id} style={curveOffset(index, books.length)}>
              <BookCard
                book={book}
                priority={index < 2}
                sizes="(min-width: 1024px) 190px, (min-width: 560px) 30vw, 45vw"
              />
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

/** Yuklanish paytidagi skeleton: kartalar bilan bir xil to'r (layout sakramaydi). */
export function LatestSkeleton() {
  return (
    <div className={booksGrid}>
      {Array.from({ length: 6 }, (_, index) => (
        <BookCardSkeleton key={index} />
      ))}
    </div>
  );
}

/** Telegram bot bandi: tekis, ajratilgan karta. Foydalanuvchi nomi sozlanmagan bo'lsa chizilmaydi. */
export function TelegramBand() {
  const t = useTranslations("home.telegram");
  if (!TELEGRAM_BOT_USERNAME) return null;
  return (
    <div className="max-w-site mx-auto w-full px-4 pb-12 sm:px-8 lg:pb-20">
      <Reveal className="border-border bg-surface relative flex flex-col items-center gap-6 rounded-2xl border px-6 py-9 text-center shadow-[0_24px_64px_-24px_rgb(0_0_0/0.18)] sm:px-12 sm:py-11 dark:shadow-none">
        <SeasonDecor kind="card" />
        <div className="flex max-w-[38.75rem] flex-col items-center gap-2">
          <h2 className="text-[1.75rem] leading-tight font-medium tracking-[-0.03em] text-balance sm:text-5xl sm:leading-none">
            {t("title")}
          </h2>
          <p className="text-muted text-sm leading-relaxed sm:text-base">{t("text")}</p>
        </div>
        <a
          href={`https://t.me/${TELEGRAM_BOT_USERNAME}`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ size: "lg" })}
        >
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M2.6 11.4l17.5-6.8c.8-.3 1.5.2 1.2 1.4l-3 14c-.2 1-.8 1.2-1.6.8l-4.5-3.3-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.6 8.4-7.6c.4-.3-.1-.5-.6-.2L6.8 14l-4.5-1.4c-1-.3-1-1 .3-1.5z" />
          </svg>
          {t("cta")}
        </a>
      </Reveal>
    </div>
  );
}

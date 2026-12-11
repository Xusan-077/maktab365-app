import { useTranslations } from "next-intl";
import { BookCard } from "@/components/site/BookCard";
import { BookCardSkeleton } from "@/components/site/BookCardSkeleton";
import { GradeTile } from "@/components/site/GradeTile";
import { GroupCard } from "@/components/site/GroupCard";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { Section, sectionLinkClass } from "@/components/ui/Section";
import { TELEGRAM_BOT_USERNAME } from "@/lib/auth/config";
import { Link } from "@/lib/i18n/navigation";
import type { PdfBook, PdfSubject } from "@/lib/pdf-books/api";
import { GROUP_URL, groupSubjects, SUBJECT_GROUPS } from "@/lib/pdf/grade-groups";
import { ROUTES } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";

const booksGrid =
  "grid grid-cols-2 gap-x-5 gap-y-6 min-[560px]:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";

/**
 * "Sinf bo'yicha": 1–11-sinf kartalari va har birida nashr qilingan kitoblar soni; kitobi yo'q sinf
 * "Tez orada" (kulrang). Sonlar yuklanmasa (`null`) ko'rsatilmaydi.
 */
export function GradesSection({ gradeCounts }: { gradeCounts: Record<number, number> | null }) {
  const t = useTranslations("home.grades");
  return (
    <Section id="home-grades" title={t("title")}>
      <div className="grid grid-cols-2 gap-3 min-[480px]:grid-cols-3 sm:grid-cols-[repeat(auto-fill,minmax(9.375rem,1fr))]">
        {GRADES.map((grade, index) => (
          <Reveal key={grade} index={index % 6} className="flex">
            <GradeTile
              grade={grade}
              bookCount={gradeCounts ? (gradeCounts[grade] ?? 0) : undefined}
              className="w-full"
            />
          </Reveal>
        ))}
      </div>
    </Section>
  );
}

/** "Fan yo'nalishlari": 5 guruh; har birida kitobi bor haqiqiy fanlar (nomlari va soni) API'dan. */
export function GroupsSection({ subjects }: { subjects: PdfSubject[] | null }) {
  const t = useTranslations("home.groups");
  return (
    <Section
      id="home-groups"
      title={t("title")}
      action={
        <Link href={ROUTES.textbooks} className={sectionLinkClass}>
          {t("all")}
        </Link>
      }
    >
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))]">
        {SUBJECT_GROUPS.map((group, index) => (
          <Reveal key={group} index={index % 5} className="flex">
            <GroupCard
              group={group}
              subjects={subjects ? groupSubjects(subjects, group) : null}
              href={`${ROUTES.textbooks}?guruh=${GROUP_URL[group]}`}
              className="w-full"
            />
          </Reveal>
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
        <div className={booksGrid}>
          {books.map((book, index) => (
            <Reveal key={book.id} index={index}>
              <BookCard
                book={book}
                priority={index < 2}
                sizes="(min-width: 1024px) 190px, (min-width: 560px) 30vw, 45vw"
              />
            </Reveal>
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
      <Reveal className="border-border bg-surface flex flex-wrap items-center justify-between gap-6 rounded-2xl border px-6 py-9 shadow-[0_24px_64px_-24px_rgb(0_0_0/0.18)] sm:px-12 sm:py-11 dark:shadow-none">
        <div className="flex max-w-[38.75rem] flex-col gap-2">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">{t("title")}</h2>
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

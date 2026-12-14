import { Check, Search } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { TeacherOnly } from "@/components/games/TeacherOnly";
import { buttonVariants } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/reveal";
import { GAME_IDS } from "@/lib/games/config";
import { Link, getPathname } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";
import { HomeBrandPanel } from "./HomeBrandPanel";

const POINTS = ["official", "free", "devices"] as const;

/**
 * Hero: chapda sarlavha, qidiruv, ikki tugma va ishonch belgilari; o'ngda «Qanday ishlaydi» brend paneli
 * (faqat `lg+`). Ostida haqiqiy raqamlar: darsliklar soni, sinflar, o'yinlar, bepulligi.
 */
export function HomeHero({ bookCount }: { bookCount: number | null }) {
  const t = useTranslations("home.hero");
  const to = useTranslations("home.offer");
  const locale = useLocale();
  const format = useFormatter();
  const action = getPathname({ href: ROUTES.textbooks, locale });

  const stats = [
    ...(bookCount
      ? [
          {
            key: "books",
            value: format.number(bookCount),
            label: t("trust.books", { count: bookCount }),
          },
        ]
      : []),
    { key: "grades", value: `${GRADES[0]}–${GRADES[GRADES.length - 1]}`, label: t("trust.grades") },
    { key: "games", value: String(GAME_IDS.length), label: t("trust.games") },
    { key: "free", value: t("trust.freeValue"), label: t("trust.free") },
  ];

  return (
    <section aria-labelledby="hero-title" className="p-3 pt-6">
      <div className="max-w-site mx-auto flex flex-col gap-6">
        <div className="grid gap-6 lg:grid-cols-[1.06fr_0.94fr]">
          <div className="flex flex-col justify-center gap-6 px-1 py-10 sm:px-5 lg:py-16 xl:px-10">
            <Reveal immediate>
              <span className="border-border text-muted inline-flex h-8 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold">
                <span aria-hidden className="bg-primary-600 size-1.5 rounded-full" />
                {t("badge")}
              </span>
            </Reveal>
            <Reveal immediate index={1}>
              <h1
                id="hero-title"
                className="max-w-[38rem] text-4xl leading-[1.08] font-light tracking-[-0.035em] text-balance sm:text-5xl lg:text-[3.5rem]"
              >
                {t("title")}
              </h1>
            </Reveal>
            <Reveal immediate index={2}>
              <p className="text-muted max-w-[34rem] text-sm leading-relaxed sm:text-base">
                {t("subtitle")}
              </p>
            </Reveal>

            <Reveal immediate index={3}>
              <form role="search" action={action} method="get" className="flex max-w-[32rem] gap-2">
                <div className="border-input-border bg-field focus-within:ring-ring/40 flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-3.5 focus-within:ring-4">
                  <label htmlFor="hero-q" className="text-muted flex">
                    <Search className="size-4" aria-label={t("searchLabel")} role="img" />
                  </label>
                  <input
                    id="hero-q"
                    type="search"
                    name="q"
                    placeholder={t("searchPlaceholder")}
                    className="placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-sm outline-none"
                  />
                </div>
                <button type="submit" className={buttonVariants({ className: "px-5" })}>
                  {t("search")}
                </button>
              </form>
            </Reveal>

            <Reveal immediate index={4} className="flex flex-wrap gap-3">
              <Link href={ROUTES.textbooks} className={buttonVariants({ variant: "secondary" })}>
                {to("books.cta")}
              </Link>
              <TeacherOnly>
                <Link href={ROUTES.games} className={buttonVariants({ variant: "secondary" })}>
                  {to("games.cta")}
                </Link>
              </TeacherOnly>
            </Reveal>

            <Reveal immediate index={5}>
              <ul className="text-muted flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {POINTS.map((point) => (
                  <li key={point} className="flex items-center gap-2">
                    <Check className="text-primary-600 size-4 shrink-0" aria-hidden />
                    {t(`points.${point}`)}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          <HomeBrandPanel />
        </div>

        <Reveal index={1}>
          <dl
            aria-label={t("trustLabel")}
            data-testid="hero-trust"
            className="border-border bg-border grid grid-cols-2 gap-px overflow-hidden rounded-2xl border lg:grid-cols-4"
          >
            {stats.map((stat) => (
              <div key={stat.key} className="bg-surface flex flex-col gap-1 px-5 py-5 sm:px-6">
                <dt className="text-3xl font-light tracking-[-0.035em] tabular-nums sm:text-4xl">
                  {stat.value}
                </dt>
                <dd className="text-muted text-sm">{stat.label}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      </div>
    </section>
  );
}

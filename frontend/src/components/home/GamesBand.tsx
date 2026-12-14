import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { GAME_IDS, GAME_KEYS } from "@/lib/games/config";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";

export interface GameStats {
  total: number;
  /** Mavzulari bor sinflar. */
  grades: number[];
}

/** Uchta sinf o'yini — kursor yoki fokus borgani kengayadigan panellar (`.expand`) — va so'z o'yini. */
export function GamesBand({ stats }: { stats: GameStats | null }) {
  const t = useTranslations("home.games");
  const tg = useTranslations("games.list");

  return (
    <Section
      id="home-games"
      centered
      title={t("title")}
      description={t("lead")}
      action={
        stats && stats.total > 0 ? (
          <p className="bg-subtle rounded-full px-4 py-2 text-sm font-semibold">
            {stats.grades.length === 1
              ? t("topicsOneGrade", { count: stats.total, grade: stats.grades[0]! })
              : t("topics", { count: stats.total })}
          </p>
        ) : null
      }
    >
      <ul className="expand flex flex-col gap-4 lg:h-[27rem] lg:flex-row">
        {GAME_IDS.map((id) => (
          <li key={id} data-game={GAME_KEYS[id]} className="min-w-0">
            <Link
              href={ROUTES.games}
              className="focus-visible:ring-ring/50 group flex h-full flex-col gap-4 rounded-3xl bg-(--game) p-3 text-white focus-visible:ring-4 focus-visible:outline-none"
            >
              <span className="flex h-52 items-center justify-center overflow-hidden rounded-2xl bg-(--game-soft) p-4 lg:h-auto lg:min-h-0 lg:flex-1">
                {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
                <img
                  src={`/games/covers/${id}.webp`}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="size-full object-contain transition-transform duration-500 group-hover:scale-105 motion-reduce:transition-none"
                />
              </span>
              <span className="flex items-end justify-between gap-3 px-3 pb-2">
                <span className="flex flex-col gap-1">
                  <h3 className="text-xl font-semibold sm:text-2xl">
                    {tg(`${GAME_KEYS[id]}.name`)}
                  </h3>
                  <span className="text-sm leading-relaxed text-white/90 lg:min-h-12">
                    {t(`items.${GAME_KEYS[id]}`)}
                  </span>
                </span>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-(--game)">
                  <ArrowRight className="size-5" aria-hidden />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href={ROUTES.games} className={buttonVariants({ size: "lg" })}>
          {t("cta")}
        </Link>
        <Link
          href={ROUTES.wordGame}
          className={buttonVariants({ size: "lg", variant: "secondary" })}
        >
          {t("words")}
        </Link>
      </div>
    </Section>
  );
}

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SeasonDecor } from "@/components/season/SeasonDecor";
import { buttonVariants } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { GAME_IDS, GAME_KEYS } from "@/lib/games/config";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES } from "@/lib/utils/routes";

/** Uchta sinf o'yini — kursor yoki fokus borgani kengayadigan panellar (`.expand`) — va so'z o'yini. */
export function GamesBand() {
  const t = useTranslations("home.games");
  const tg = useTranslations("games.list");

  return (
    <Section id="home-games" centered title={t("title")} description={t("lead")}>
      <ul className="expand flex flex-col gap-4 lg:h-[28rem] lg:flex-row">
        {GAME_IDS.map((id, index) => (
          <li key={id} data-game={GAME_KEYS[id]} className="relative min-w-0">
            <SeasonDecor kind="card" className="inset-x-4" />
            <Link
              href={ROUTES.games}
              className="focus-visible:ring-ring/50 group relative flex h-full flex-col gap-4 overflow-hidden rounded-[2rem] bg-(--game) p-3 text-white shadow-sm ring-1 ring-black/5 transition-shadow duration-300 hover:shadow-xl focus-visible:ring-4 focus-visible:outline-none motion-reduce:transition-none"
            >
              <span className="relative flex h-52 items-center justify-center overflow-hidden rounded-3xl bg-(--game-soft) p-4 lg:h-auto lg:min-h-0 lg:flex-1">
                <span
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(circle,rgb(0_0_0/0.09)_1.5px,transparent_1.5px)] bg-[length:18px_18px] opacity-60 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
                />
                <span
                  aria-hidden
                  className="absolute top-4 left-4 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold tracking-wider text-(--game-ink) tabular-nums"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                {/* eslint-disable-next-line @next/next/no-img-element -- siqilgan WebP, bezak */}
                <img
                  src={`/games/covers/${id}.webp`}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="relative size-full object-contain transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-105 motion-reduce:transition-none"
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
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-(--game) transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-45 motion-reduce:transition-none">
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

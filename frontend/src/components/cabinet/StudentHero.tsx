"use client";

import { ArrowRight, Medal } from "lucide-react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { CountUp, TierBar, useRankName } from "@/components/rank/rank-ui";
import { buttonVariants } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Skeleton";
import { useXp } from "@/hooks/useXp";
import { Link } from "@/lib/i18n/navigation";
import { rankOf } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

/** Bezak: unvon rangidagi yassi doiralar (gradientsiz). */
function Orbs() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <span className="absolute -top-16 -right-10 size-56 rounded-full bg-[var(--r1)] opacity-30" />
      <span className="absolute -right-4 -bottom-20 size-40 rounded-full bg-[var(--r2)] opacity-20" />
      <span className="absolute top-6 right-40 size-3 rounded-full bg-[var(--r2)] opacity-60 max-sm:hidden" />
      <span className="absolute right-24 bottom-10 size-2 rounded-full bg-[var(--r3)] opacity-60 max-sm:hidden" />
    </div>
  );
}

/** O'quvchi paneli bosh sahifasining tepasi: salom, joriy unvon, XP va asosiy harakat. */
export function StudentHero({ name }: { name: string }) {
  const t = useTranslations("cabinet");
  const tr = useTranslations("rank");
  const rankName = useRankName();
  const query = useXp();
  const xp = query.data ?? 0;
  const rank = rankOf(xp);
  const ready = query.data !== undefined;

  return (
    <section
      aria-labelledby="student-hero-title"
      data-testid="student-hero"
      data-tier={rank.tier}
      className="rank-theme relative overflow-hidden rounded-3xl border border-[var(--rt-line)] bg-[var(--rt-wash)] p-5 sm:p-7"
    >
      <Orbs />
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
        <Link
          href={ROUTES.cabinetLevel}
          aria-label={t("home.myLevel")}
          className="self-center rounded-full transition-transform duration-300 hover:scale-105 focus-visible:scale-105"
        >
          {ready ? (
            <RankBadge tier={rank.tier} division={rank.division} size={132} animated assemble />
          ) : (
            <Skeleton className="size-[132px] rounded-full" />
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h1
              id="student-hero-title"
              className="text-foreground text-2xl font-semibold tracking-tight text-balance sm:text-3xl"
            >
              {t("greeting", { name })}
            </h1>
            <p className="text-muted text-pretty">{t("home.lead")}</p>
          </div>

          {query.isError ? null : ready ? (
            <div className="flex flex-col gap-2" data-testid="rank-panel">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-lg font-semibold text-[var(--rt-ink)]">
                    {rankName(rank.tier, rank.division)}
                  </span>
                  <span className="text-muted text-sm">{tr("level", { level: rank.level })}</span>
                </p>
                <p className="text-sm font-semibold text-[var(--rt-ink)]">
                  <CountUp value={xp} /> XP
                </p>
              </div>
              <TierBar percent={rank.percent} label={tr("progress")} />
              <p className="text-muted text-sm tabular-nums">
                {rank.nextXp === null ? tr("max", { xp }) : tr("toNext", { xp, next: rank.nextXp })}
              </p>
            </div>
          ) : (
            <Skeleton className="h-16 w-full rounded-xl" />
          )}

          <div className="flex flex-wrap gap-2">
            <Link href={ROUTES.cabinetTextbooks} className={buttonVariants({ size: "lg" })}>
              {t("home.textbooks")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href={ROUTES.cabinetLevel}
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }))}
            >
              <Medal className="size-4" aria-hidden />
              {t("home.myLevel")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

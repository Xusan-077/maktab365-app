"use client";

import { ArrowRight, Check, Lock, Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { CountUp, TierBar, useRankName } from "@/components/rank/rank-ui";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Link } from "@/lib/i18n/navigation";
import {
  journeyPercent,
  MAX_LEVEL,
  RANK_TIERS,
  rankOf,
  tierRange,
  TIER_RANGES,
} from "@/lib/ranks/ranks";
import { questionsFor } from "@/lib/ranks/xp-rules";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

function StatCard({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-border bg-surface flex flex-col gap-1 rounded-2xl border p-4">
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="text-foreground text-2xl font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

/** «Umumiy»: joriy nishon katta, keyingi darajagacha yo'l, unvon bosqichlari va keyingi unvon. */
export function OverviewTab({ xp, onShowLevels }: { xp: number; onShowLevels: () => void }) {
  const t = useTranslations("level.overview");
  const tr = useTranslations("rank");
  const rankName = useRankName();
  const rank = rankOf(xp);
  const tierIndex = RANK_TIERS.indexOf(rank.tier);
  const current = tierRange(rank.tier);
  const nextTier = TIER_RANGES[tierIndex + 1];
  const left = rank.nextXp === null ? 0 : rank.nextXp - xp;

  return (
    <div className="flex flex-col gap-4">
      <section
        data-tier={rank.tier}
        aria-label={rankName(rank.tier, rank.division)}
        className="rank-theme relative flex flex-col items-center gap-6 overflow-hidden rounded-3xl border border-[var(--rt-line)] bg-[var(--rt-wash)] p-6 md:flex-row md:p-8"
      >
        <span
          aria-hidden
          className="absolute -top-24 -left-24 size-72 rounded-full bg-[var(--r1)] opacity-25"
        />
        <div className="relative">
          <RankBadge tier={rank.tier} division={rank.division} size={196} animated assemble />
        </div>
        <div className="relative flex w-full min-w-0 flex-1 flex-col gap-3 text-center md:text-left">
          <p className="text-muted text-sm font-medium">{tr("level", { level: rank.level })}</p>
          <h2 className="text-3xl font-semibold tracking-tight text-[var(--rt-ink)] sm:text-4xl">
            {rankName(rank.tier, rank.division)}
          </h2>
          <p className="text-foreground text-xl font-semibold" data-testid="level-xp">
            <CountUp value={xp} /> XP
          </p>
          <TierBar percent={rank.percent} label={tr("progress")} />
          {rank.nextXp === null ? (
            <p className="font-semibold text-[var(--rt-ink)]">{t("maxed")}</p>
          ) : (
            <div className="flex flex-col gap-0.5">
              <p className="text-foreground font-medium tabular-nums">
                {t("toNext", { xp: left })}
              </p>
              <p className="text-muted text-sm">
                {t("estimate", {
                  easy: questionsFor(left, "easy"),
                  hard: questionsFor(left, "hard"),
                })}
              </p>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-2 pt-1 md:justify-start">
            <Link href={ROUTES.cabinetTextbooks} className={buttonVariants({ size: "lg" })}>
              {t("start")}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Button variant="secondary" size="lg" onClick={onShowLevels}>
              <Route className="size-4" aria-hidden />
              {t("allLevels")}
            </Button>
          </div>
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("totalXp")}>
          <CountUp value={xp} />
        </StatCard>
        <StatCard label={t("level")}>{t("of", { value: rank.level, max: MAX_LEVEL })}</StatCard>
        <StatCard label={t("tier")}>
          {t("of", { value: tierIndex + 1, max: RANK_TIERS.length })}
        </StatCard>
        <StatCard label={t("journey")}>{t("percent", { percent: journeyPercent(xp) })}</StatCard>
      </dl>

      <div className="grid gap-4 lg:grid-cols-2">
        <section
          data-tier={rank.tier}
          className="rank-theme border-border bg-surface flex flex-col gap-4 rounded-3xl border p-5"
        >
          <h3 className="text-foreground font-semibold">{t("divisions")}</h3>
          <ol className="grid grid-cols-3 gap-2">
            {current.levels.map((item) => {
              const done = item.level < rank.level;
              const here = item.level === rank.level;
              return (
                <li
                  key={item.level}
                  aria-current={here ? "step" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1.5 rounded-2xl border p-3 text-center",
                    here ? "border-[var(--rt-fill)] bg-[var(--rt-wash)]" : "border-transparent",
                  )}
                >
                  <RankBadge
                    tier={item.tier}
                    division={item.division}
                    size={64}
                    locked={!done && !here}
                  />
                  <span className="text-foreground text-sm font-medium">
                    {rankName(item.tier, item.division)}
                  </span>
                  <span className="text-muted flex items-center gap-1 text-xs">
                    {done ? (
                      <Check className="size-3.5 text-[var(--rt-fill)]" aria-hidden />
                    ) : (
                      !here && <Lock className="size-3.5" aria-hidden />
                    )}
                    {tr("level", { level: item.level })}
                  </span>
                </li>
              );
            })}
          </ol>
        </section>

        {nextTier && (
          <section
            data-tier={nextTier.tier}
            className="rank-theme border-border bg-surface flex items-center gap-4 rounded-3xl border p-5"
          >
            <RankBadge tier={nextTier.tier} division={1} size={96} locked />
            <div className="flex min-w-0 flex-col gap-1">
              <h3 className="text-muted text-sm font-medium">{t("nextTier")}</h3>
              <p className="text-xl font-semibold text-[var(--rt-ink)]">
                {tr(`tier.${nextTier.tier}`)}
              </p>
              <p className="text-muted text-sm tabular-nums">
                {t("nextTierNeed", { xp: Math.max(0, nextTier.fromXp - xp) })}
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

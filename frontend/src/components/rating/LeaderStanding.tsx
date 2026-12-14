"use client";

import { ArrowDownToLine, TrendingUp, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { CountUp } from "@/components/rank/rank-ui";
import { Button } from "@/components/ui/Button";
import type { Leaders } from "@/lib/rating/api";

/** O'z o'rni: o'rin, XP, oldingi o'ringa qancha qolgani; ro'yxatda bo'lsa — unga o'tish. */
export function LeaderStanding({
  me,
  count,
  onShow,
}: {
  me: NonNullable<Leaders["me"]>;
  count: number;
  onShow?: () => void;
}) {
  const t = useTranslations("rating");
  return (
    <section
      aria-label={t("standing.title")}
      className="border-primary-600/40 bg-primary-soft flex flex-wrap items-center gap-x-5 gap-y-3 rounded-2xl border p-4"
      data-testid="rating-standing"
    >
      <div className="flex items-baseline gap-2">
        <span className="text-4xl font-black tabular-nums">
          #<CountUp value={me.rank} />
        </span>
        <span className="text-muted text-sm">{t("standing.of", { count })}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-sm">
        <span className="font-semibold tabular-nums">{t("xp", { xp: me.score })}</span>
        <span className="text-muted flex items-center gap-1.5">
          {me.gap === null ? (
            <Trophy className="size-4" aria-hidden />
          ) : (
            <TrendingUp className="size-4" aria-hidden />
          )}
          {me.gap === null ? t("standing.first") : t("standing.gap", { xp: me.gap })}
        </span>
      </div>
      {onShow && (
        <Button variant="secondary" size="sm" onClick={onShow}>
          <ArrowDownToLine className="size-4" aria-hidden />
          {t("standing.show")}
        </Button>
      )}
    </section>
  );
}

"use client";

import { ArrowDownToLine, BookOpen, Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { CountUp } from "@/components/rank/rank-ui";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Link } from "@/lib/i18n/navigation";
import type { LeaderRow, Leaders } from "@/lib/rating/api";
import { ROUTES } from "@/lib/utils/routes";
import { LeaderAvatar } from "./LeaderAvatar";

/** O'z o'rni va poyga: oldingi o'quvchiga qancha qolgani chiziqda ko'rinadi. */
export function LeaderStanding({
  me,
  count,
  ahead,
  label,
  canQuiz,
  onShow,
}: {
  me: NonNullable<Leaders["me"]>;
  count: number;
  /** Bitta pog'ona yuqoridagi o'quvchi (ro'yxatda bo'lsa). */
  ahead?: LeaderRow;
  label: (row: LeaderRow) => string;
  canQuiz: boolean;
  onShow?: () => void;
}) {
  const t = useTranslations("rating");
  const target = me.gap === null ? me.score : me.score + me.gap;
  const ratio = target > 0 ? me.score / target : 0;

  return (
    <section
      aria-label={t("standing.title")}
      className="bg-primary-600 rounded-ds-lg flex flex-col gap-4 p-5 text-white shadow-lg sm:p-6"
      data-testid="rating-standing"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="flex items-baseline gap-2">
          <span className="text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
            #<CountUp value={me.rank} />
          </span>
          <span className="text-sm text-white/80">{t("standing.of", { count })}</span>
        </p>
        <p className="text-2xl font-semibold tabular-nums">{t("xp", { xp: me.score })}</p>
      </div>

      <div className="flex items-center gap-3">
        <div aria-hidden className="relative h-3 flex-1 rounded-full bg-white/25">
          <div
            className="h-full origin-left rounded-full bg-white motion-safe:animate-[score-fill_0.9s_ease-out_both]"
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>
        {ahead ? (
          <LeaderAvatar title={ahead.title} className="text-primary-700 size-10 bg-white text-sm" />
        ) : (
          <Trophy aria-hidden className="size-8 flex-none" />
        )}
      </div>

      <div className="flex flex-col gap-0.5">
        <p className="text-lg font-semibold">
          {me.gap === null ? t("standing.first") : t("standing.gap", { xp: me.gap })}
        </p>
        {ahead && me.gap !== null && (
          <p className="text-sm text-white/80">{t("standing.target", { name: label(ahead) })}</p>
        )}
      </div>

      {(canQuiz || onShow) && (
        <div className="flex flex-wrap gap-2">
          {canQuiz && (
            <Link href={ROUTES.cabinetTextbooks} className={buttonVariants({ variant: "accent" })}>
              <BookOpen className="size-4" aria-hidden />
              {t("standing.quiz")}
            </Link>
          )}
          {onShow && (
            <Button variant="stage" onClick={onShow}>
              <ArrowDownToLine className="size-4" aria-hidden />
              {t("standing.show")}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

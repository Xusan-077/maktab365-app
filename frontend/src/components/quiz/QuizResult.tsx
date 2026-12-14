"use client";

import { RotateCcw, Star } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { XpLine } from "@/components/rank/RankPanel";
import { Button } from "@/components/ui/Button";
import { m } from "@/components/ui/motion";
import { useSound } from "@/hooks/useSound";
import type { QuizSession } from "@/lib/quiz/api";
import { rankOf, ROMAN } from "@/lib/ranks/ranks";
import { cn } from "@/lib/utils/cn";

/** Test yakuni: yulduz (jonlar tugasa — yo'q), yig'ilgan XP va qayta urinish. */
export function QuizResult({
  session,
  back,
  onRestart,
  restarting,
}: {
  session: QuizSession;
  back: ReactNode;
  onRestart: () => void;
  restarting: boolean;
}) {
  const t = useTranslations("quiz.result");
  const passed = session.status === "passed";
  const { play } = useSound();
  const right = session.answers.filter(Boolean).length;
  const tr = useTranslations("rank");
  const rank = rankOf(session.total_xp);
  const levelUp = rank.level > rankOf(session.total_xp - session.xp_earned).level;

  useEffect(() => {
    if (levelUp) play("bonus");
    else if (passed) play("tada");
  }, [levelUp, passed, play]);

  return (
    <section
      data-testid="quiz-result"
      data-status={session.status}
      className="border-ds-line bg-ds-surface flex flex-col items-center gap-3 rounded-3xl border p-6 text-center"
    >
      <h2 className="text-ds-ink text-2xl font-medium">{passed ? t("passed") : t("failed")}</h2>
      <span role="img" aria-label={t("stars", { stars: session.stars })} className="flex gap-2">
        {[1, 2, 3].map((n) => (
          <m.span
            key={n}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: n * 0.18, type: "spring", stiffness: 320, damping: 14 }}
          >
            <Star
              className={cn(
                "size-12",
                n <= session.stars ? "fill-amber-400 text-amber-500" : "text-ds-line",
              )}
              aria-hidden
            />
          </m.span>
        ))}
      </span>
      <p className="text-ds-muted text-sm">
        {t("score", { correct: right, total: session.total })}
      </p>
      <p className="text-ds-ink text-xl font-semibold tabular-nums" data-testid="quiz-xp">
        {t("xp", { xp: session.xp_earned })}
      </p>
      <div className="flex w-full max-w-xs flex-col items-center gap-2" data-level-up={levelUp}>
        <RankBadge
          tier={rank.tier}
          division={rank.division}
          size={levelUp ? 180 : 96}
          assemble={levelUp}
          animated
        />
        <p className="text-ds-ink text-lg font-medium" role="status">
          {levelUp && `${tr("levelUp")} `}
          {tr(`tier.${rank.tier}`)} {ROMAN[rank.division - 1]}
        </p>
        <XpLine xp={session.total_xp} />
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button onClick={onRestart} loading={restarting} data-testid="quiz-restart">
          <RotateCcw className="size-4" aria-hidden />
          {t("restart")}
        </Button>
        {back}
      </div>
    </section>
  );
}

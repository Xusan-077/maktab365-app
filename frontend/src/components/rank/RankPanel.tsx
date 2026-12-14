"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/hooks/useAuth";
import { quizQueries } from "@/lib/quiz/api";
import { MAX_LEVEL, rankAt, rankOf, ROMAN, xpForLevel } from "@/lib/ranks/ranks";
import { RankBadge } from "./RankBadge";

/** Ko'rsatiladigan keyingi (hali olinmagan) unvonlar soni. */
const UPCOMING = 4;

/** Joriy daraja ichidagi XP chizig'i. */
export function XpLine({ xp }: { xp: number }) {
  const t = useTranslations("rank");
  const rank = rankOf(xp);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <ProgressBar value={rank.percent} max={100} label={t("progress")} />
      <p className="text-ds-muted text-sm tabular-nums">
        {rank.nextXp === null ? t("max", { xp }) : t("toNext", { xp, next: rank.nextXp })}
      </p>
    </div>
  );
}

/** Kabinet bosh sahifasi: joriy nishon, XP chizig'i va keyingi unvonlar soyada. */
export function RankPanel() {
  const t = useTranslations("rank");
  const { signedIn } = useAuth();
  const query = useQuery({ ...quizQueries.xp(), enabled: signedIn });
  if (query.isError) return null;
  if (query.data === undefined) return <Skeleton className="h-48 w-full rounded-3xl" />;

  const xp = query.data;
  const rank = rankOf(xp);
  const next = Array.from({ length: Math.min(UPCOMING, MAX_LEVEL - rank.level) }, (_, i) =>
    rankAt(rank.level + 1 + i),
  );
  const name = (tier: typeof rank.tier, division: number) =>
    `${t(`tier.${tier}`)} ${ROMAN[division - 1]}`;

  return (
    <section
      aria-labelledby="rank-title"
      data-testid="rank-panel"
      className="border-ds-line bg-ds-surface flex flex-col gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center sm:gap-6"
    >
      <div className="self-center">
        <RankBadge tier={rank.tier} division={rank.division} size={144} animated />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div>
          <h2 id="rank-title" className="text-ds-ink text-2xl font-light">
            {name(rank.tier, rank.division)}
          </h2>
          <p className="text-ds-muted text-sm">{t("level", { level: rank.level })}</p>
        </div>
        <XpLine xp={xp} />
        {next.length > 0 && (
          <ul aria-label={t("upcoming")} className="flex gap-3 overflow-x-auto pt-1">
            {next.map((item) => (
              <li key={item.level} className="flex w-20 flex-none flex-col items-center gap-1">
                <RankBadge tier={item.tier} division={item.division} size={56} locked />
                <span className="text-ds-muted text-center text-xs">
                  {name(item.tier, item.division)}
                </span>
                <span className="text-ds-muted text-xs tabular-nums">
                  {t("need", { xp: xpForLevel(item.level) })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

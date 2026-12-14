"use client";

import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { TierBar, useRankName } from "@/components/rank/rank-ui";
import { rankOf } from "@/lib/ranks/ranks";
import type { LeaderRow } from "@/lib/rating/api";

/** Ochilgan o'quvchi: unvoni, keyingi darajagacha yo'li va mendan qanchalik farqi. */
export function LeaderDetails({
  row,
  myScore,
  id,
}: {
  row: LeaderRow;
  /** O'zimning davrdagi XP'im; o'zim yoki ustoz bo'lsa — yo'q. */
  myScore: number | null;
  id: string;
}) {
  const t = useTranslations("rating");
  const rankName = useRankName();
  const rank = rankOf(row.total_xp);
  const name = rankName(rank.tier, rank.division);
  const difference = myScore === null || row.is_mine ? null : row.score - myScore;

  return (
    <div
      id={id}
      data-tier={rank.tier}
      data-testid="rating-details"
      className="rank-theme bg-surface border-border text-foreground flex items-center gap-4 rounded-xl border p-4 text-left motion-safe:animate-[ui-rise_0.25s_ease-out]"
    >
      <RankBadge tier={rank.tier} division={rank.division} size={56} />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 text-sm">
        <p className="font-semibold">{name}</p>
        <TierBar percent={rank.percent} label={name} />
        <p className="text-muted tabular-nums">{t("details.total", { xp: row.total_xp })}</p>
        {difference !== null && (
          <p className="font-medium">
            {difference === 0
              ? t("details.equal")
              : t(difference > 0 ? "details.ahead" : "details.behind", {
                  xp: Math.abs(difference),
                })}
          </p>
        )}
      </div>
    </div>
  );
}

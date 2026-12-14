"use client";

import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { rankOf } from "@/lib/ranks/ranks";
import type { LeaderRow } from "@/lib/rating/api";
import { cn } from "@/lib/utils/cn";
import { MY_ROW } from "./leader-labels";
import { LeaderAvatar } from "./LeaderAvatar";
import { LeaderDetails } from "./LeaderDetails";

/** 2-1-3 tartibida; rang — mavjud unvon ranglari (oltin, kumush, bronza). */
const PLACES = [
  { index: 1, tier: "silver", height: "h-20 sm:h-24", delay: "0.15s" },
  { index: 0, tier: "gold", height: "h-28 sm:h-36", delay: "0.35s" },
  { index: 2, tier: "bronze", height: "h-14 sm:h-16", delay: "0s" },
] as const;

const DETAILS_ID = "rating-podium-details";

/** Sahna: ustunlar ko'tarilib chiqadi (bronza → kumush → oltin), bosilsa tafsilot ochiladi. */
export function LeaderPodium({
  rows,
  label,
  myScore,
  open,
  onToggle,
}: {
  rows: LeaderRow[];
  label: (row: LeaderRow) => string;
  myScore: number | null;
  open: number | null;
  onToggle: (index: number) => void;
}) {
  const t = useTranslations("rating");
  const selected = open !== null && open < 3 ? rows[open] : undefined;

  return (
    <div className="bg-primary-900 rounded-ds-lg flex flex-col gap-3 px-3 pt-8 text-white sm:px-6">
      <ol
        aria-label={t("podium")}
        className="grid grid-cols-3 items-end gap-2 sm:gap-4"
        data-testid="rating-podium"
      >
        {PLACES.map(({ index, tier, height, delay }) => {
          const row = rows[index];
          if (!row) return <li key={index} aria-hidden />;
          const rank = rankOf(row.total_xp);
          return (
            <li
              key={index}
              id={row.is_mine ? MY_ROW : undefined}
              data-tier={tier}
              data-mine={row.is_mine || undefined}
              className="rank-theme min-w-0"
            >
              <button
                type="button"
                onClick={() => onToggle(index)}
                aria-expanded={open === index}
                aria-controls={open === index ? DETAILS_ID : undefined}
                className="group flex w-full min-w-0 cursor-pointer flex-col items-center gap-2 text-center"
              >
                <span
                  className="relative transition-transform group-hover:-translate-y-1 motion-safe:animate-[ui-pop-in_0.4s_ease-out_both] motion-reduce:group-hover:translate-y-0"
                  style={{ animationDelay: delay }}
                >
                  {index === 0 && (
                    <Crown
                      aria-hidden
                      className="absolute -top-6 left-1/2 size-7 -translate-x-1/2 fill-[var(--r2)] text-[var(--r2)]"
                    />
                  )}
                  <LeaderAvatar
                    title={row.title}
                    className={cn(
                      "text-primary-700 border-4 border-[var(--r2)] bg-white",
                      index === 0 ? "size-20 text-2xl" : "size-14 text-lg",
                      row.is_mine && "ring-4 ring-white",
                    )}
                  />
                  <span className="absolute -right-2 -bottom-1">
                    <RankBadge tier={rank.tier} division={rank.division} size={28} />
                  </span>
                </span>
                <span className="w-full min-w-0">
                  <span className="block truncate text-sm font-semibold">
                    {label(row)}
                    {row.is_mine && <span className="ml-1 text-xs font-bold">{t("you")}</span>}
                  </span>
                  <span className="block text-xs text-white/75 tabular-nums">
                    {t("xp", { xp: row.score })}
                  </span>
                </span>
                <span
                  className={cn(
                    "flex w-full origin-bottom items-start justify-center rounded-t-2xl bg-[var(--r2)] pt-3 text-3xl font-bold text-[var(--r4)] tabular-nums motion-safe:animate-[podium-rise_0.6s_cubic-bezier(0.22,1,0.36,1)_both]",
                    height,
                  )}
                  style={{ animationDelay: delay }}
                >
                  {row.rank}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {selected && (
        <div className="pb-3">
          <LeaderDetails id={DETAILS_ID} row={selected} myScore={myScore} />
        </div>
      )}
    </div>
  );
}

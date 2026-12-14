"use client";

import { Crown } from "lucide-react";
import { useTranslations } from "next-intl";
import { EASE_OUT, m } from "@/components/ui/motion";
import type { LeaderRow } from "@/lib/rating/api";
import { cn } from "@/lib/utils/cn";
import { MY_ROW } from "./leader-labels";
import { LeaderAvatar } from "./LeaderAvatar";

/** 2-1-3 tartibida; rang — mavjud unvon ranglari (oltin, kumush, bronza). */
const PLACES = [
  { index: 1, tier: "silver", height: "h-20" },
  { index: 0, tier: "gold", height: "h-28" },
  { index: 2, tier: "bronze", height: "h-14" },
] as const;

export function LeaderPodium({
  rows,
  label,
}: {
  rows: LeaderRow[];
  label: (row: LeaderRow) => string;
}) {
  const t = useTranslations("rating");
  return (
    <ol
      aria-label={t("podium")}
      className="grid grid-cols-3 items-end gap-2 sm:gap-4"
      data-testid="rating-podium"
    >
      {PLACES.map(({ index, tier, height }, order) => {
        const row = rows[index];
        if (!row) return <li key={index} aria-hidden />;
        const name = label(row);
        return (
          <m.li
            key={index}
            id={row.is_mine ? MY_ROW : undefined}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.4,
              ease: EASE_OUT,
              delay: 0.08 * (order === 1 ? 0 : order + 1),
            }}
            data-tier={tier}
            className="rank-theme flex min-w-0 flex-col items-center gap-2 text-center"
          >
            <span className="relative">
              {index === 0 && (
                <Crown
                  aria-hidden
                  className="absolute -top-5 left-1/2 size-6 -translate-x-1/2 text-[var(--rt-fill)]"
                />
              )}
              <LeaderAvatar
                title={row.title}
                className={cn(
                  "border-2 border-[var(--rt-fill)]",
                  index === 0 ? "size-16 text-lg" : "size-12",
                  row.is_mine && "ring-primary-600 ring-2 ring-offset-2",
                )}
              />
            </span>
            <span className="w-full min-w-0">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="text-muted block text-xs tabular-nums">
                {t("xp", { xp: row.score })}
              </span>
            </span>
            <span
              className={cn(
                "flex w-full items-start justify-center rounded-t-2xl border border-b-0 border-[var(--rt-line)] bg-[var(--rt-wash)] pt-2 text-2xl font-black text-[var(--rt-ink)] tabular-nums",
                height,
              )}
            >
              {row.rank}
            </span>
          </m.li>
        );
      })}
    </ol>
  );
}

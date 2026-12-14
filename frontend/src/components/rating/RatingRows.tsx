"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { rankOf } from "@/lib/ranks/ranks";
import type { Rating, RatingRow } from "@/lib/rating/api";
import { ratingHref } from "@/lib/rating/url";
import { cn } from "@/lib/utils/cn";
import { ScoreBar } from "./ScoreBar";

export function RatingRows({ base, data }: { base: string; data: Rating }) {
  const t = useTranslations("rating");
  const locale = useLocale() as Locale;
  const { scope, period } = data;

  const label = (row: RatingRow): string => {
    if (scope === "students") return row.title || t("anonymous");
    if (scope === "classes") {
      const letter = row.class_letter === "other" ? "" : row.class_letter;
      return t("class", { grade: row.grade ?? 0, letter });
    }
    if (scope === "schools") {
      return [t("school", { number: row.number ?? 0 }), row.title].filter(Boolean).join(" · ");
    }
    return row.name ? getLocalized(row.name, locale) : "";
  };

  const href = (row: RatingRow) => {
    if (scope === "students") return null;
    const place = {
      regions: { viloyat: Number(row.id) },
      districts: { tuman: Number(row.id) },
      schools: { maktab: row.id },
      classes: { maktab: data.path.school?.id, sinf: row.id },
    }[scope];
    return ratingHref(base, period, place);
  };

  const top = Math.max(0, ...data.results.map((row) => row.score));

  return (
    <ol className="flex flex-col gap-2" data-testid={`rating-${scope}`}>
      {data.results.map((row, index) => {
        const rank = row.total_xp === null ? null : rankOf(row.total_xp);
        return (
          <li key={row.id || index}>
            <Row
              href={href(row)}
              className={cn(
                "border-border bg-surface flex min-h-16 items-center gap-3 rounded-xl border p-3",
                row.is_mine && "border-primary-600 bg-primary-soft",
              )}
            >
              <span className="w-8 flex-none text-center font-bold tabular-nums">{row.rank}</span>
              {rank && <RankBadge tier={rank.tier} division={rank.division} size={40} />}
              <span className="min-w-0 flex-1">
                <span className="block font-medium break-words">
                  {label(row)}
                  {row.is_mine && (
                    <span className="text-link ml-2 text-xs font-bold">{t("you")}</span>
                  )}
                </span>
                {row.students !== null && (
                  <span className="text-muted block text-xs">
                    {t("students", { count: row.students })}
                  </span>
                )}
                <ScoreBar score={row.score} max={top} />
              </span>
              <span className="flex-none text-sm font-semibold tabular-nums">
                {t("xp", { xp: row.score })}
              </span>
            </Row>
          </li>
        );
      })}
    </ol>
  );
}

function Row({
  href,
  className,
  children,
}: {
  href: string | null;
  className: string;
  children: ReactNode;
}) {
  return href ? (
    <Link href={href} className={cn(className, "hover:bg-subtle transition-colors")}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, MapPin, School, Trophy, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { listItem, m } from "@/components/ui/motion";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { rankOf } from "@/lib/ranks/ranks";
import {
  ratingQueries,
  type LeaderRow,
  type Leaders,
  type LeadersScope,
  type RatingPeriod,
} from "@/lib/rating/api";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import { classLetter, MY_ROW } from "./leader-labels";
import { LeaderAvatar } from "./LeaderAvatar";
import { LeaderPodium } from "./LeaderPodium";
import { LeaderStanding } from "./LeaderStanding";

const PROFILE_HREF = `${ROUTES.settings}?tahrir=profil`;

/** Doiradagi o'quvchilar: doira tanlovi, o'z o'rni, uchtalik va ro'yxat. */
export function LeadersBoard({
  scopes,
  scope,
  period,
  onScope,
}: {
  scopes: readonly LeadersScope[];
  scope: LeadersScope;
  period: RatingPeriod;
  onScope: (scope: LeadersScope) => void;
}) {
  const t = useTranslations("rating");
  const { data, isPending, isError, refetch } = useQuery(ratingQueries.leaders(scope, period));

  if (isPending) return <Skeleton className="h-[28rem] w-full rounded-2xl" />;
  if (isError || !data) {
    return (
      <EmptyState
        icon={Trophy}
        action={<Button onClick={() => void refetch()}>{t("retry")}</Button>}
      >
        {t("loadError")}
      </EmptyState>
    );
  }
  // Ustozda sinf yo'q — «Sinfim» ko'rsatilmaydi.
  const visible = scopes.filter((id) => id !== "class" || data.home.is_student);
  return (
    <div className="flex flex-col gap-4">
      {visible.length > 1 && (
        <ScopePicker scopes={visible} value={scope} home={data.home} onChange={onScope} />
      )}
      <Board data={data} />
    </div>
  );
}

function ScopePicker({
  scopes,
  value,
  home,
  onChange,
}: {
  scopes: readonly LeadersScope[];
  value: LeadersScope;
  home: Leaders["home"];
  onChange: (scope: LeadersScope) => void;
}) {
  const t = useTranslations("rating");
  const locale = useLocale() as Locale;
  const names: Record<LeadersScope, string | null> = {
    country: null,
    region: home.region && getLocalized(home.region.name, locale),
    district: home.district && getLocalized(home.district.name, locale),
    school: home.school && t("school", { number: home.school.number }),
    class:
      home.grade && home.class_letter
        ? t("class", { grade: home.grade, letter: classLetter(home.class_letter) })
        : null,
  };
  return (
    <SegmentedControl
      legend={t("scopeLabel")}
      hideLegend
      value={value}
      onChange={onChange}
      options={scopes.map((id) => ({
        value: id,
        label: <span className="block truncate">{names[id] ?? t(`scopes.${id}`)}</span>,
        testId: `rating-scope-${id}`,
      }))}
    />
  );
}

function Board({ data }: { data: Leaders }) {
  const t = useTranslations("rating");
  const locale = useLocale() as Locale;
  const [flash, setFlash] = useState(false);

  if (data.missing) return <Missing missing={data.missing} />;
  if (data.results.length === 0) {
    return (
      <EmptyState
        icon={Trophy}
        action={
          <Link href={ROUTES.cabinetTextbooks} className={buttonVariants({ size: "sm" })}>
            <BookOpen className="size-4" aria-hidden />
            {t("startQuiz")}
          </Link>
        }
      >
        {t("emptyBoard")}
      </EmptyState>
    );
  }

  const label = (row: LeaderRow) => row.title || t("anonymous");
  const detail = (row: LeaderRow) => {
    if (row.area) return getLocalized(row.area, locale);
    if (row.grade) return t("class", { grade: row.grade, letter: classLetter(row.class_letter) });
    return null;
  };
  const mineListed = data.results.some((row) => row.is_mine);
  const showMe = () => {
    document.getElementById(MY_ROW)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(true);
    window.setTimeout(() => setFlash(false), 1600);
  };
  const rest = data.results.slice(3);

  return (
    <div className="flex flex-col gap-5">
      {data.me && (
        <LeaderStanding me={data.me} count={data.count} onShow={mineListed ? showMe : undefined} />
      )}
      <LeaderPodium key={`${data.scope}:${data.period}`} rows={data.results} label={label} />
      {rest.length > 0 && (
        <ol aria-label={t("list")} className="flex flex-col gap-2" data-testid="rating-leaders">
          {rest.map((row, index) => (
            <LeaderItem
              key={`${data.scope}:${data.period}:${row.rank}:${index}`}
              row={row}
              index={index}
              label={label(row)}
              detail={detail(row)}
              flash={row.is_mine && flash}
            />
          ))}
        </ol>
      )}
    </div>
  );
}

function LeaderItem({
  row,
  index,
  label,
  detail,
  flash,
}: {
  row: LeaderRow;
  index: number;
  label: string;
  detail: string | null;
  flash: boolean;
}) {
  const t = useTranslations("rating");
  const rank = rankOf(row.total_xp);
  return (
    <m.li
      id={row.is_mine ? MY_ROW : undefined}
      variants={listItem}
      initial="hidden"
      animate="show"
      custom={index}
      className={cn(
        "border-border bg-surface flex min-h-16 items-center gap-3 rounded-xl border p-3 transition-shadow",
        row.is_mine && "border-primary-600 bg-primary-soft",
        flash && "ring-primary-600 ring-2",
      )}
      data-mine={row.is_mine || undefined}
    >
      <span className="text-muted w-8 flex-none text-center font-bold tabular-nums">
        {row.rank}
      </span>
      <LeaderAvatar title={row.title} className="size-10 text-sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {label}
          {row.is_mine && <span className="text-link ml-2 text-xs font-bold">{t("you")}</span>}
        </span>
        {detail && <span className="text-muted block truncate text-xs">{detail}</span>}
      </span>
      <RankBadge tier={rank.tier} division={rank.division} size={32} />
      <span className="w-20 flex-none text-right text-sm font-semibold tabular-nums">
        {t("xp", { xp: row.score })}
      </span>
    </m.li>
  );
}

const MISSING_ICON = {
  district: MapPin,
  school: School,
  school_pending: School,
  class: UserRound,
} as const;

function Missing({ missing }: { missing: NonNullable<Leaders["missing"]> }) {
  const t = useTranslations("rating");
  return (
    <EmptyState
      icon={MISSING_ICON[missing]}
      action={
        missing === "school_pending" ? undefined : (
          <Link href={PROFILE_HREF} className={buttonVariants({ size: "sm" })}>
            {t("fillProfile")}
          </Link>
        )
      }
    >
      {t(`missing.${missing}`)}
    </EmptyState>
  );
}

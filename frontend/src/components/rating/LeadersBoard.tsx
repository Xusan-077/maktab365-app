"use client";

import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  BookOpen,
  ChevronDown,
  MapPin,
  School,
  Trophy,
  Globe2,
  UsersRound,
  UserRound,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { RankBadge } from "@/components/rank/RankBadge";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { listItem, m } from "@/components/ui/motion";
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
import { LeaderDetails } from "./LeaderDetails";
import { LeaderPodium } from "./LeaderPodium";
import { LeaderStanding } from "./LeaderStanding";
import { ScoreBar } from "./ScoreBar";

const SCOPE_ICONS = {
  country: Globe2,
  region: MapPin,
  district: MapPin,
  school: School,
  class: UsersRound,
} as const;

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
  // Doira almashganda tanlov chiplari joyida qoladi, eski ro'yxat xiralashib turadi.
  const {
    data,
    isPending,
    isPlaceholderData,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    ...ratingQueries.leaders(scope, period),
    placeholderData: keepPreviousData,
  });

  if (isPending) return <Skeleton className="h-[28rem] w-full rounded-2xl" />;
  if (!data) {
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
      <div
        aria-busy={isPlaceholderData}
        className={cn("transition-opacity", isPlaceholderData && "opacity-50")}
      >
        <Board key={`${data.scope}:${data.period}`} data={data} />
      </div>
      {hasNextPage && (
        <Button
          variant="secondary"
          onClick={() => void fetchNextPage()}
          disabled={isFetchingNextPage}
          className="self-center"
        >
          {t("loadMore")}
        </Button>
      )}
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
    <div role="group" aria-label={t("scopeLabel")} className="flex flex-wrap gap-2">
      {scopes.map((id) => {
        const Icon = SCOPE_ICONS[id];
        return (
          <Chip
            key={id}
            selected={id === value}
            onClick={() => onChange(id)}
            data-testid={`rating-scope-${id}`}
          >
            <Icon className="size-4" aria-hidden />
            {names[id] ?? t(`scopes.${id}`)}
          </Chip>
        );
      })}
    </div>
  );
}

function Board({ data }: { data: Leaders }) {
  const t = useTranslations("rating");
  const locale = useLocale() as Locale;
  const [flash, setFlash] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);
  const standingRef = useRef<HTMLDivElement>(null);
  const listed = data.results.some((row) => row.is_mine);

  // O'rin kartasi ham, o'z qatorim ham ko'rinmasa — pastda suzuvchi tugma chiqadi.
  useEffect(() => {
    const targets = [standingRef.current, document.getElementById(MY_ROW)].filter(
      (node) => node !== null,
    );
    if (targets.length < 2 || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
      }
      setPinned(visible.size === 0);
    });
    targets.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [data]);

  if (data.missing) return <Missing missing={data.missing} />;

  const label = (row: LeaderRow) => row.title || t("anonymous");
  const detail = (row: LeaderRow) => {
    if (row.area) return getLocalized(row.area, locale);
    if (row.grade) return t("class", { grade: row.grade, letter: classLetter(row.class_letter) });
    return null;
  };
  const showMe = () => {
    document.getElementById(MY_ROW)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlash(true);
    window.setTimeout(() => setFlash(false), 1600);
  };
  const toggle = (index: number) => setOpen((current) => (current === index ? null : index));
  const top = data.results[0]?.score ?? 0;
  // Hech kimda XP yo'q (masalan, oy boshi): o'rin va shohsupa o'rniga taklif, ro'yxat qoladi.
  const me = top > 0 ? data.me : null;
  const myScore = me?.score ?? null;
  const podium = data.results.slice(0, 3).filter((row) => row.score > 0);
  const rest = data.results.slice(podium.length);

  return (
    <div className="flex flex-col gap-5">
      {me && (
        <div ref={standingRef}>
          <LeaderStanding
            me={me}
            count={data.count}
            ahead={data.results.find((row) => !row.is_mine && row.rank === me.rank - 1)}
            label={label}
            canQuiz={data.home.is_student}
            onShow={listed ? showMe : undefined}
          />
        </div>
      )}
      {podium.length > 0 ? (
        <LeaderPodium rows={podium} label={label} myScore={myScore} open={open} onToggle={toggle} />
      ) : (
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
      )}
      {rest.length > 0 && (
        <ol aria-label={t("list")} className="flex flex-col gap-2" data-testid="rating-leaders">
          {rest.map((row, index) => (
            <LeaderItem
              key={`${row.rank}:${index}`}
              row={row}
              index={index}
              label={label(row)}
              detail={detail(row)}
              top={top}
              myScore={myScore}
              open={open === index + podium.length}
              onToggle={() => toggle(index + podium.length)}
              flash={row.is_mine && flash}
            />
          ))}
        </ol>
      )}
      {pinned && me && (
        <Button
          onClick={showMe}
          className="sticky bottom-20 z-10 self-center shadow-xl lg:bottom-4"
        >
          <ArrowDownToLine className="size-4" aria-hidden />
          {t("standing.pinned", { rank: me.rank })}
        </Button>
      )}
    </div>
  );
}

function LeaderItem({
  row,
  index,
  label,
  detail,
  top,
  myScore,
  open,
  onToggle,
  flash,
}: {
  row: LeaderRow;
  index: number;
  label: string;
  detail: string | null;
  top: number;
  myScore: number | null;
  open: boolean;
  onToggle: () => void;
  flash: boolean;
}) {
  const t = useTranslations("rating");
  const rank = rankOf(row.total_xp);
  const detailsId = `rating-details-${index}`;
  return (
    <m.li
      id={row.is_mine ? MY_ROW : undefined}
      variants={listItem}
      initial="hidden"
      animate="show"
      custom={index}
      className="flex flex-col gap-2"
      data-mine={row.is_mine || undefined}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? detailsId : undefined}
        className={cn(
          "border-border bg-surface hover:border-primary-300 flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-[border-color,box-shadow] hover:shadow-md",
          row.is_mine && "border-primary-600 bg-primary-soft",
          flash && "ring-primary-600 ring-2",
        )}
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
          <ScoreBar score={row.score} max={top} />
        </span>
        <RankBadge tier={rank.tier} division={rank.division} size={32} />
        <span className="w-16 flex-none text-right text-sm font-semibold tabular-nums sm:w-20">
          {t("xp", { xp: row.score })}
        </span>
        <ChevronDown
          aria-hidden
          className={cn("text-muted size-4 flex-none transition-transform", open && "rotate-180")}
        />
      </button>
      {open && <LeaderDetails id={detailsId} row={row} myScore={myScore} />}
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

"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowDownRight,
  ArrowUpRight,
  BookMarked,
  BookOpen,
  Download,
  Files,
  Gamepad2,
  Inbox,
  Layers,
  Library,
  Minus,
  Plus,
  Presentation,
  RefreshCw,
  Sparkles,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Panel } from "@/components/admin/games/DashboardParts";
import {
  ChartTable,
  DonutChart,
  Legend,
  LineChart,
  SeriesLegend,
  StackedBar,
} from "@/components/admin/overview/OverviewCharts";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonVariants } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { OVERVIEW_SERIES, seriesColor, trend, type OverviewSeries } from "@/lib/admin/overview";
import { adminQueries } from "@/lib/admin/queries";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { AdminDashboard, AdminOverview, AdminOverviewPeriod } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";
import { QueryError } from "./QueryError";

const PERIODS: readonly AdminOverviewPeriod[] = [7, 30, 90];
const NS = "admin.overview";

function TrendBadge({ current, previous }: { current: number; previous: number }) {
  const t = useTranslations(`${NS}.trend`);
  const value = trend(current, previous);
  const Icon: LucideIcon =
    value.kind === "up" || value.kind === "new"
      ? ArrowUpRight
      : value.kind === "down"
        ? ArrowDownRight
        : Minus;
  const text =
    value.kind === "up" || value.kind === "down"
      ? t(value.kind, { percent: value.percent })
      : t(value.kind);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-medium",
        value.kind === "up" || value.kind === "new"
          ? "bg-success-soft text-success-soft-foreground"
          : value.kind === "down"
            ? "bg-danger-soft text-danger-soft-foreground"
            : "bg-subtle text-muted",
      )}
      title={t("vsPrevious")}
    >
      <Icon aria-hidden className="size-3.5" />
      {text}
    </span>
  );
}

/** Ko'rsatkich: chapda seriya rangidagi belgi (diagramma bilan bir xil identifikatsiya). */
function KpiTile({
  icon: Icon,
  label,
  value,
  hint,
  color,
  href,
  trendOf,
  testId,
}: {
  icon: LucideIcon;
  label: string;
  value: number;
  hint: ReactNode;
  color: string;
  href: string;
  trendOf?: [number, number];
  testId: string;
}) {
  return (
    <Link
      href={href}
      data-testid={testId}
      className="border-border bg-surface hover:border-primary-600/40 focus-visible:ring-ring group flex flex-col gap-3 rounded-xl border p-4 transition-shadow hover:shadow-md focus-visible:ring-4 focus-visible:outline-none"
    >
      <span className="flex items-center justify-between gap-2">
        <span
          aria-hidden
          className="flex size-9 items-center justify-center rounded-lg text-white"
          style={{ background: color }}
        >
          <Icon className="size-5" />
        </span>
        {trendOf && <TrendBadge current={trendOf[0]} previous={trendOf[1]} />}
      </span>
      <span className="flex flex-col gap-0.5">
        <span className="text-muted text-sm">{label}</span>
        <span className="text-3xl font-bold tabular-nums">{value}</span>
        <span className="text-muted text-xs">{hint}</span>
      </span>
    </Link>
  );
}

function Kpis({ data }: { data: AdminOverview }) {
  const t = useTranslations(`${NS}.kpi`);
  const { totals, period, previous } = data;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <KpiTile
        icon={Users}
        label={t("users")}
        value={totals.users}
        hint={t("usersHint", { students: totals.students, teachers: totals.teachers })}
        color="var(--chart-5)"
        href={ADMIN_ROUTES.users}
        trendOf={[period.signups, previous.signups]}
        testId="kpi-users"
      />
      <KpiTile
        icon={Sparkles}
        label={t("active")}
        value={totals.active_learners}
        hint={t("activeHint")}
        color="var(--color-primary-600)"
        href={ADMIN_ROUTES.stats}
        testId="kpi-active"
      />
      <KpiTile
        icon={BookOpen}
        label={t("bookOpens")}
        value={period.book_opens}
        hint={t("bookOpensHint", { pages: totals.page_views })}
        color={seriesColor("book_opens")}
        href={ADMIN_ROUTES.stats}
        trendOf={[period.book_opens, previous.book_opens]}
        testId="kpi-book-opens"
      />
      <KpiTile
        icon={Presentation}
        label={t("deckOpens")}
        value={period.deck_opens}
        hint={t("deckOpensHint")}
        color={seriesColor("deck_opens")}
        href={`${ADMIN_ROUTES.presentations}?bolim=analitika`}
        trendOf={[period.deck_opens, previous.deck_opens]}
        testId="kpi-deck-opens"
      />
      <KpiTile
        icon={Gamepad2}
        label={t("games")}
        value={period.game_sessions}
        hint={t("gamesHint", { questions: totals.questions })}
        color={seriesColor("game_sessions")}
        href={ADMIN_ROUTES.games}
        trendOf={[period.game_sessions, previous.game_sessions]}
        testId="kpi-games"
      />
      <KpiTile
        icon={Download}
        label={t("downloads")}
        value={period.downloads}
        hint={t("downloadsHint")}
        color={seriesColor("downloads")}
        href={ADMIN_ROUTES.stats}
        trendOf={[period.downloads, previous.downloads]}
        testId="kpi-downloads"
      />
    </div>
  );
}

function Activity({ data }: { data: AdminOverview }) {
  const t = useTranslations(NS);
  const locale = useLocale() as Locale;
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set(["downloads", "signups"]));
  const labels = data.daily.map((day) => formatDate(day.day, locale, "dayMonth"));
  const visible = OVERVIEW_SERIES.filter((series) => !hidden.has(series.key));
  const toggle = (key: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      // Kamida bitta seriya ko'rinib turadi.
      else if (OVERVIEW_SERIES.length - next.size > 1) next.add(key);
      return next;
    });
  const name = (key: OverviewSeries) => t(`series.${key}`);
  return (
    <Panel
      id="overview-activity"
      title={t("activity.title")}
      subtitle={t("activity.subtitle")}
      className="lg:col-span-2"
    >
      <SeriesLegend
        label={t("activity.legend")}
        hidden={hidden}
        onToggle={toggle}
        items={OVERVIEW_SERIES.map((series) => ({
          key: series.key,
          label: name(series.key),
          color: series.color,
          total: data.period[series.key],
        }))}
      />
      <LineChart
        label={t("activity.label", { days: data.days })}
        labels={labels}
        axisEvery={data.days <= 7 ? 1 : data.days <= 30 ? 5 : 15}
        testId="overview-activity-chart"
        series={visible.map((series) => ({
          key: series.key,
          label: name(series.key),
          color: series.color,
          values: data.daily.map((day) => day[series.key]),
        }))}
      />
      <ChartTable
        summary={t("table")}
        head={[t("activity.day"), ...OVERVIEW_SERIES.map((series) => name(series.key))]}
        rows={data.daily.map((day, i) => [
          labels[i],
          ...OVERVIEW_SERIES.map((series) => day[series.key]),
        ])}
      />
    </Panel>
  );
}

function UsersPanel({ data }: { data: AdminOverview }) {
  const t = useTranslations(`${NS}.users`);
  const { totals } = data;
  return (
    <Panel id="overview-users" title={t("title")} subtitle={t("subtitle")}>
      {totals.users === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <DonutChart
          testId="overview-users"
          label={t("label")}
          centerLabel={t("total")}
          centerValue={totals.users}
          percentLabel={(percent) => t("percent", { percent })}
          items={[
            {
              key: "students",
              label: t("students"),
              value: totals.students,
              color: "var(--chart-1)",
            },
            {
              key: "teachers",
              label: t("teachers"),
              value: totals.teachers,
              color: "var(--chart-2)",
            },
            { key: "staff", label: t("staff"), value: totals.staff, color: "var(--chart-3)" },
          ]}
        />
      )}
      <p className="text-muted flex items-center gap-2 text-sm">
        <UserPlus aria-hidden className="size-4" />
        {t("signups", { count: data.period.signups, days: data.days })}
      </p>
    </Panel>
  );
}

const CONTENT_META = {
  textbooks: { icon: BookOpen, href: ADMIN_ROUTES.pdfBooks },
  library: { icon: BookMarked, href: ADMIN_ROUTES.libraryList },
  presentations: { icon: Presentation, href: ADMIN_ROUTES.presentations },
  games: { icon: Gamepad2, href: ADMIN_ROUTES.games },
} as const;

function ContentPanel({ data }: { data: AdminOverview }) {
  const t = useTranslations(`${NS}.content`);
  return (
    <Panel id="overview-content" title={t("title")} subtitle={t("subtitle")}>
      <ul className="flex flex-col gap-4" data-testid="overview-content">
        {data.content.map((row) => {
          const { icon: Icon, href } = CONTENT_META[row.key];
          return (
            <li key={row.key} className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-sm">
                <Icon aria-hidden className="text-muted size-4" />
                <Link href={href} className="font-medium underline-offset-4 hover:underline">
                  {t(`sections.${row.key}`)}
                </Link>
                <span className="text-muted ml-auto tabular-nums">
                  {t("ready", { ready: row.ready, total: row.total })}
                </span>
              </div>
              <StackedBar
                label={t("barLabel", {
                  section: t(`sections.${row.key}`),
                  ready: row.ready,
                  problems: row.problems,
                  draft: row.draft,
                })}
                segments={[
                  {
                    key: "ready",
                    label: t("legend.ready"),
                    value: row.ready,
                    className: "bg-success",
                  },
                  {
                    key: "problems",
                    label: t(`legend.problems_${row.key}`),
                    value: row.problems,
                    className: "bg-danger",
                  },
                  {
                    key: "draft",
                    label: t("legend.draft"),
                    value: row.draft,
                    className: "bg-muted/40",
                  },
                ]}
              />
            </li>
          );
        })}
      </ul>
      <Legend
        items={[
          { key: "ready", label: t("legend.ready"), className: "bg-success" },
          { key: "problems", label: t("legend.problems"), className: "bg-danger" },
          { key: "draft", label: t("legend.draft"), className: "bg-muted/40" },
        ]}
      />
    </Panel>
  );
}

const SUBJECT_SERIES = ["book_opens", "deck_opens", "game_sessions"] as const;

function SubjectsPanel({ data }: { data: AdminOverview }) {
  const t = useTranslations(NS);
  const locale = useLocale() as Locale;
  const max = Math.max(1, ...data.subjects.map((row) => row.total));
  return (
    <Panel
      id="overview-subjects"
      title={t("subjects.title")}
      subtitle={t("subjects.subtitle")}
      className="lg:col-span-2"
    >
      {data.subjects.length === 0 ? (
        <p className="text-muted py-6 text-center text-sm">{t("subjects.empty")}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3" data-testid="overview-subjects">
            {data.subjects.map((row) => {
              const title = row.title ? getLocalized(row.title as LocalizedText, locale) : row.slug;
              return (
                <li
                  key={row.slug}
                  className="grid grid-cols-[8rem_1fr_3rem] items-center gap-3 text-sm"
                >
                  <span className="truncate" title={title}>
                    {title}
                  </span>
                  <StackedBar
                    max={max}
                    label={t("subjects.barLabel", {
                      subject: title,
                      books: row.book_opens,
                      decks: row.deck_opens,
                      games: row.game_sessions,
                    })}
                    segments={SUBJECT_SERIES.map((key) => ({
                      key,
                      label: t(`series.${key}`),
                      value: row[key],
                      color: seriesColor(key),
                    }))}
                  />
                  <span className="text-right font-semibold tabular-nums">{row.total}</span>
                </li>
              );
            })}
          </ul>
          <Legend
            items={SUBJECT_SERIES.map((key) => ({
              key,
              label: t(`series.${key}`),
              color: seriesColor(key),
            }))}
          />
        </>
      )}
    </Panel>
  );
}

function QuickActions({ newMessages }: { newMessages: number }) {
  const t = useTranslations("admin.dashboard");
  const to = useTranslations(NS);
  const actions = [
    { href: ADMIN_ROUTES.newPdfBook, label: t("addBook"), Icon: Plus, primary: true },
    { href: ADMIN_ROUTES.bulkPdfBooks, label: t("bulkUpload"), Icon: Files },
    { href: ADMIN_ROUTES.presentations, label: to("actions.decks"), Icon: Presentation },
    { href: ADMIN_ROUTES.games, label: to("actions.games"), Icon: Gamepad2 },
    { href: ADMIN_ROUTES.subjects, label: t("addSubject"), Icon: Library },
    {
      href: ADMIN_ROUTES.messages,
      label: to("actions.messages", { count: newMessages }),
      Icon: Inbox,
    },
  ] as const;
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map(({ href, label, Icon, ...rest }) => (
        <Link
          key={href}
          href={href}
          className={cn(
            buttonVariants({ variant: "primary" in rest ? "primary" : "secondary", size: "sm" }),
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </div>
  );
}

function RecentMessages({ data }: { data: AdminDashboard }) {
  const t = useTranslations("admin.dashboard");
  const tk = useTranslations("support.kinds");
  return (
    <Panel
      id="overview-messages"
      title={t("recentMessages")}
      action={
        <Link
          href={ADMIN_ROUTES.messages}
          className="text-link text-sm font-medium hover:underline"
        >
          {t("allMessages")}
        </Link>
      }
    >
      {data.recent_messages.length === 0 ? (
        <p className="text-muted text-sm">{t("noMessages")}</p>
      ) : (
        <ul className="divide-border divide-y">
          {data.recent_messages.map((message) => (
            <li key={message.id} className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0">
              <span className="text-muted text-xs">{tk(message.kind ?? "question")}</span>
              <p className="line-clamp-2 text-sm">{message.message}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function RecentActivity({ data }: { data: AdminDashboard }) {
  const t = useTranslations("admin.dashboard");
  const ta = useTranslations("admin.audit");
  const locale = useLocale() as Locale;
  return (
    <Panel id="overview-recent" title={t("recentActivity")} className="lg:col-span-2">
      {data.recent_activity.length === 0 ? (
        <EmptyState icon={Layers}>{t("noActivity")}</EmptyState>
      ) : (
        <ol className="divide-border divide-y" data-testid="recent-activity">
          {data.recent_activity.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2.5 first:pt-0 last:pb-0"
            >
              <p className="text-sm">
                <span className="font-medium">{entry.actor_label}</span>{" "}
                {ta.has(`actions.${entry.action}`) ? ta(`actions.${entry.action}`) : entry.action}{" "}
                <span className="text-muted">
                  {ta.has(`targets.${entry.target_type}`)
                    ? ta(`targets.${entry.target_type}`)
                    : entry.target_type}
                </span>{" "}
                <span className="font-medium">{entry.target_label}</span>
              </p>
              <time className="text-muted text-xs" dateTime={entry.created_at}>
                {formatDate(entry.created_at, locale, "dateTime")}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/**
 * Admin bosh sahifasi: davr (7/30/90 kun), asosiy ko'rsatkichlar (oldingi davr bilan), platforma
 * faolligi (ko'p seriyali, interaktiv), foydalanuvchilar, kontent tayyorligi, fanlar bo'yicha
 * faollik, tezkor amallar, oxirgi o'zgarishlar va yangi xabarlar.
 */
export function DashboardView() {
  const t = useTranslations("admin.dashboard");
  const to = useTranslations(NS);
  const [days, setDays] = useState<AdminOverviewPeriod>(30);
  const overview = useQuery(adminQueries.overview(days));
  const recent = useQuery(adminQueries.dashboard());
  const fetching = overview.isFetching || recent.isFetching;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={to("description")}
        action={
          <Button
            variant="secondary"
            disabled={fetching}
            onClick={() => {
              void overview.refetch();
              void recent.refetch();
            }}
          >
            <RefreshCw className={cn("size-4", fetching && "animate-spin")} aria-hidden />
            {t("refresh")}
          </Button>
        }
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={to("period")} className="flex gap-2">
          {PERIODS.map((period) => (
            <Chip key={period} selected={days === period} onClick={() => setDays(period)}>
              {to("lastDays", { days: period })}
            </Chip>
          ))}
        </div>
        <QuickActions newMessages={overview.data?.totals.new_messages ?? 0} />
      </div>

      {overview.error ? (
        <QueryError error={overview.error} onRetry={() => void overview.refetch()} />
      ) : overview.isPending ? (
        <div role="status" aria-label={t("loading")} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-36 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-80 rounded-xl" />
        </div>
      ) : (
        <div className="flex flex-col gap-4" data-testid="overview">
          <Kpis data={overview.data} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Activity data={overview.data} />
            <UsersPanel data={overview.data} />
            <SubjectsPanel data={overview.data} />
            <ContentPanel data={overview.data} />
          </div>
        </div>
      )}

      {recent.error ? (
        <QueryError error={recent.error} onRetry={() => void recent.refetch()} />
      ) : recent.isPending ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <RecentActivity data={recent.data} />
          <RecentMessages data={recent.data} />
        </div>
      )}
    </div>
  );
}

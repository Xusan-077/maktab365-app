"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Activity as ActivityIcon, CalendarDays, UserCheck, UserPlus, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { BarList, ColumnChart } from "@/components/admin/games/DashboardCharts";
import { Kpi, MoreButton, Panel, SimpleTable } from "@/components/admin/games/DashboardParts";
import { ChartTable, LineChart, SeriesLegend } from "@/components/admin/overview/OverviewCharts";
import { TrendBadge } from "@/components/admin/overview/TrendBadge";
import { PeriodPicker } from "@/components/admin/PeriodPicker";
import { QueryError } from "@/components/admin/QueryError";
import { PageHeader } from "@/components/layout/PageHeader";
import { Avatar } from "@/components/layout/UserMenu";
import { Skeleton } from "@/components/ui/Skeleton";
import { sharePercent } from "@/lib/admin/game-dashboard";
import { seriesColor } from "@/lib/admin/overview";
import { adminQueries } from "@/lib/admin/queries";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import type { UsersDashboard as Dashboard, UsersDashboardPeriod } from "@/lib/admin/types";
import { userContact, userLabel } from "@/lib/admin/user-label";
import { serializeUserParams } from "@/lib/admin/user-params";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";

const NS = "admin.usersDashboard";
const REGIONS_VISIBLE = 8;
const SERIES = [
  { key: "active", color: "var(--chart-1)" },
  { key: "signups", color: seriesColor("signups") },
] as const;

function Kpis({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.kpi`);
  const { totals, period, previous } = data;
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      <Kpi
        icon={Users}
        label={t("users")}
        value={totals.users}
        hint={t("usersHint", { blocked: totals.blocked })}
        testId="kpi-users"
      />
      <Kpi
        icon={UserPlus}
        label={t("signups")}
        value={period.signups}
        hint={<TrendBadge current={period.signups} previous={previous.signups} />}
        color={seriesColor("signups")}
        testId="kpi-signups"
      />
      <Kpi
        icon={ActivityIcon}
        label={t("active")}
        value={period.active}
        hint={<TrendBadge current={period.active} previous={previous.active} />}
        color="var(--chart-1)"
        testId="kpi-active"
      />
      <Kpi
        icon={CalendarDays}
        label={t("daily")}
        value={totals.avg_daily_active}
        hint={t("dailyHint")}
        color="var(--chart-1)"
        testId="kpi-daily"
      />
      <Kpi
        icon={UserCheck}
        label={t("onboarded")}
        value={`${sharePercent(totals.onboarded, totals.learners)}%`}
        hint={t("onboardedHint", { done: totals.onboarded, total: totals.learners })}
        testId="kpi-onboarded"
      />
    </dl>
  );
}

function Activity({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.activity`);
  const tc = useTranslations(NS);
  const locale = useLocale() as Locale;
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const labels = data.daily.map((day) => formatDate(day.day, locale, "dayMonth"));
  // Oxirgi ko'rinib turgan seriya yashirilmaydi.
  const toggle = (key: string) =>
    setHidden((current) => (current.has(key) || current.size > 0 ? new Set() : new Set([key])));
  return (
    <Panel
      id="users-activity"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-2"
    >
      {data.period.active === 0 && data.period.signups === 0 ? (
        <p className="text-muted py-10 text-center text-sm">{t("empty")}</p>
      ) : (
        <>
          <SeriesLegend
            label={t("title")}
            hidden={hidden}
            onToggle={toggle}
            items={SERIES.map(({ key, color }) => ({
              key,
              color,
              label: t(key),
              total: data.period[key],
            }))}
          />
          <LineChart
            label={t("label", { days: data.days })}
            labels={labels}
            axisEvery={data.days <= 7 ? 1 : data.days <= 30 ? 5 : 15}
            testId="users-activity-chart"
            series={SERIES.filter(({ key }) => !hidden.has(key)).map(({ key, color }) => ({
              key,
              color,
              label: t(key),
              values: data.daily.map((day) => day[key]),
            }))}
          />
          <ChartTable
            summary={tc("table")}
            head={[t("day"), t("active"), t("signups")]}
            rows={data.daily.map((day, i) => [labels[i], day.active, day.signups])}
          />
        </>
      )}
    </Panel>
  );
}

/** Nomli ulushlar paneli: qiymat va `total` ga nisbatan foiz. */
function Shares({
  id,
  title,
  subtitle,
  rows,
  total,
}: {
  id: string;
  title: string;
  subtitle: string;
  rows: { key: string; label: string; value: number }[];
  total: number;
}) {
  const t = useTranslations(NS);
  return (
    <Panel id={id} title={title} subtitle={subtitle}>
      <BarList
        testId={id}
        data={rows.map((row) => ({
          ...row,
          valueLabel: t("share", { count: row.value, percent: sharePercent(row.value, total) }),
        }))}
      />
    </Panel>
  );
}

function Grades({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.grades`);
  const tc = useTranslations(NS);
  const name = (grade: number | null) => (grade === null ? t("none") : t("grade", { grade }));
  return (
    <Panel id="users-grades" title={t("title")} subtitle={t("subtitle")} className="lg:col-span-2">
      <ColumnChart
        testId="users-grades"
        label={t("title")}
        tableLabel={tc("table")}
        data={data.by_grade.map((row) => ({
          key: String(row.grade),
          value: row.users,
          axisLabel: row.grade === null ? "—" : String(row.grade),
          tooltip: `${name(row.grade)}: ${tc("people", { count: row.users })}`,
        }))}
        table={
          <SimpleTable
            head={[t("title"), tc("users")]}
            rows={data.by_grade.map((row) => [name(row.grade), row.users])}
          />
        }
      />
    </Panel>
  );
}

function Regions({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.regions`);
  const tc = useTranslations(NS);
  const locale = useLocale() as Locale;
  const [all, setAll] = useState(false);
  const rows = all ? data.by_region : data.by_region.slice(0, REGIONS_VISIBLE);
  return (
    <Panel id="users-regions" title={t("title")} subtitle={t("subtitle")}>
      {rows.length === 0 ? (
        <p className="text-muted text-sm">{tc("empty")}</p>
      ) : (
        <BarList
          testId="users-regions"
          data={rows.map((row) => ({
            key: String(row.code),
            label: row.name ? getLocalized(row.name as LocalizedText, locale) : t("none"),
            value: row.users,
            valueLabel: tc("usersActive", { users: row.users, active: row.active }),
          }))}
        />
      )}
      <MoreButton
        hidden={data.by_region.length - REGIONS_VISIBLE}
        expanded={all}
        onToggle={() => setAll((value) => !value)}
      />
    </Panel>
  );
}

function Schools({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.schools`);
  const tc = useTranslations(NS);
  const locale = useLocale() as Locale;
  return (
    <Panel id="users-schools" title={t("title")} subtitle={t("subtitle")}>
      {data.top_schools.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <ol className="divide-border flex flex-col divide-y" data-testid="users-schools">
          {data.top_schools.map((school) => (
            <li key={school.id} className="flex items-center justify-between gap-3 py-2">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">
                  {t("school", { number: school.number })}
                  {school.name && ` · ${school.name}`}
                </span>
                <span className="text-muted truncate text-xs">
                  {getLocalized(school.district as LocalizedText, locale)}
                </span>
              </span>
              <span className="text-muted shrink-0 text-sm tabular-nums">
                {tc("usersActive", { users: school.users, active: school.active })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/** Eng faollar: bosilsa ro'yxatda shu foydalanuvchi topiladi. */
function TopUsers({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.top`);
  const tc = useTranslations(NS);
  const tr = useTranslations("admin.roles");
  const unnamed = useTranslations("admin.users")("unnamed");
  return (
    <Panel id="users-top" title={t("title")} subtitle={t("subtitle")} className="lg:col-span-2">
      {data.top_users.length === 0 ? (
        <p className="text-muted text-sm">{tc("empty")}</p>
      ) : (
        <ol className="divide-border -mx-2 flex flex-col divide-y" data-testid="users-top">
          {data.top_users.map((user) => {
            const label = userLabel(user, unnamed);
            const search = user.email || user.phone || user.display_name;
            const details = [
              tr(user.role),
              user.grade ? tc("grades.grade", { grade: user.grade }) : "",
              userContact(user),
            ];
            return (
              <li key={user.id}>
                <Link
                  href={`${ADMIN_ROUTES.users}?${serializeUserParams({ search })}`}
                  className="hover:bg-subtle focus-visible:ring-ring flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 focus-visible:ring-4 focus-visible:outline-none"
                >
                  <Avatar name={label} image={user.avatar_url} className="shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{label}</span>
                    <span className="text-muted truncate text-xs">
                      {details.filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end text-sm tabular-nums">
                    <span className="font-semibold">{t("days", { count: user.active_days })}</span>
                    <span className="text-muted text-xs">{t("xp", { xp: user.xp })}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}

function Content({ data }: { data: Dashboard }) {
  const t = useTranslations(NS);
  const tr = useTranslations("admin.roles");
  return (
    <>
      <Kpis data={data} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Activity data={data} />
        <Shares
          id="users-roles"
          title={t("roles.title")}
          subtitle={t("roles.subtitle")}
          total={data.totals.users}
          rows={data.by_role.map((row) => ({
            key: row.role,
            label: tr(row.role),
            value: row.users,
          }))}
        />
        <Shares
          id="users-features"
          title={t("features.title")}
          subtitle={t("features.subtitle")}
          total={data.totals.users}
          rows={data.by_feature.map((row) => ({
            key: row.feature,
            label: t(`features.${row.feature}`),
            value: row.users,
          }))}
        />
        <Shares
          id="users-frequency"
          title={t("frequency.title")}
          subtitle={t("frequency.subtitle")}
          total={data.period.active}
          rows={data.by_frequency.map((row) => ({
            key: row.bucket,
            label: t("frequency.days", { range: row.bucket }),
            value: row.users,
          }))}
        />
        <Shares
          id="users-methods"
          title={t("methods.title")}
          subtitle={t("methods.subtitle")}
          total={data.totals.users}
          rows={data.by_method.map((row) => ({
            key: row.method,
            label: t(`methods.${row.method}`),
            value: row.users,
          }))}
        />
        <TopUsers data={data} />
        <Schools data={data} />
        <Grades data={data} />
        <Regions data={data} />
      </div>
    </>
  );
}

/** «Foydalanuvchilar → Analitika»: davr (7/30/90 kun), o'sish, faollik, taqsimotlar, eng faollar. */
export function UsersDashboard({ nav }: { nav?: ReactNode }) {
  const t = useTranslations(NS);
  const [days, setDays] = useState<UsersDashboardPeriod>(30);
  const { data, error, isPending, isPlaceholderData, refetch } = useQuery(
    adminQueries.usersDashboard(days),
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      {nav}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PeriodPicker value={days} onChange={setDays} />
        <p className="text-muted max-w-xl text-sm">{t("note")}</p>
      </div>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-4" aria-busy>
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col gap-4 transition-opacity",
            isPlaceholderData && "opacity-60",
          )}
          aria-busy={isPlaceholderData}
          data-testid="users-dashboard"
        >
          <Content data={data} />
        </div>
      )}
    </div>
  );
}

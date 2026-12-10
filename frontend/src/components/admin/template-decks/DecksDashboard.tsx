"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Eye,
  Globe,
  MousePointerClick,
  Presentation,
  Users,
} from "lucide-react";
import { subjectTone } from "@/lib/games/subject-tone";
import { useLocale, useTranslations } from "next-intl";
import { BarList, ColumnChart } from "@/components/admin/games/DashboardCharts";
import { Kpi, MoreButton, Panel, SimpleTable } from "@/components/admin/games/DashboardParts";
import { QueryError } from "@/components/admin/QueryError";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { sharePercent } from "@/lib/admin/game-dashboard";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { getTemplateDecksAdminApi } from "@/lib/template-decks/admin-api";
import { deckKeys, deckQueries } from "@/lib/template-decks/queries";
import type {
  DeckCoverageGrade,
  DeckDashboard,
  DeckDashboardPeriod,
  DeckDashboardRow,
} from "@/lib/template-decks/types";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";
import { DeckPreviewDialog } from "./DeckPreviewDialog";

const PERIODS: readonly DeckDashboardPeriod[] = [7, 30, 90];

/** Tur ranglari (identity; tartib serverdan — ko'pidan kamiga). */
const SOURCE_BAR: Record<string, string> = {
  pptx: "bg-primary-600",
  pdf: "bg-accent-400",
  json: "bg-primary-300",
  html: "bg-success",
  template: "bg-muted",
};

type Open = (id: string) => void;

function Kpis({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard.kpi");
  const { totals } = data;
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Kpi
        icon={Presentation}
        label={t("presentations")}
        value={totals.presentations}
        hint={t("presentationsHint", { published: totals.published, draft: totals.draft })}
        color="var(--chart-2)"
        testId="kpi-presentations"
      />
      <Kpi
        icon={Globe}
        label={t("visible")}
        value={totals.visible}
        hint={t("visibleHint", { textbook: totals.textbook, free: totals.free })}
        testId="kpi-visible"
      />
      <Kpi
        icon={MousePointerClick}
        label={t("opens")}
        value={totals.opens}
        hint={t("opensHint", { total: totals.all_time_opens })}
        color="var(--chart-2)"
        testId="kpi-opens"
      />
      <Kpi
        icon={Eye}
        label={t("opened")}
        value={totals.opened_presentations}
        hint={t("openedHint", { never: totals.never_opened })}
        color="var(--chart-4)"
        testId="kpi-opened"
      />
      <Kpi
        icon={Users}
        label={t("learners")}
        value={totals.learners}
        hint={t("learnersHint")}
        color="var(--chart-5)"
        testId="kpi-learners"
      />
      <Kpi
        icon={totals.problems > 0 ? AlertTriangle : CheckCircle2}
        label={t("problems")}
        value={totals.problems}
        hint={totals.problems > 0 ? t("problemsHint") : t("problemsOk")}
        tone={totals.problems > 0 ? "danger" : "success"}
        testId="kpi-problems"
      />
    </dl>
  );
}

function Activity({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard");
  const locale = useLocale() as Locale;
  const step = data.days <= 7 ? 1 : data.days <= 30 ? 5 : 15;
  const last = data.daily.length - 1;
  const days = data.daily.map((day, index) => {
    const label = formatDate(day.day, locale, "dayMonth");
    return {
      key: day.day,
      value: day.opens,
      axisLabel: (last - index) % step === 0 ? label : "",
      tooltip: t("activity.tooltip", { day: label, count: day.opens }),
      label,
    };
  });
  return (
    <Panel
      id="decks-activity"
      title={t("activity.title")}
      subtitle={t("activity.subtitle")}
      className="lg:col-span-2"
    >
      {data.totals.opens === 0 ? (
        <p className="text-muted py-10 text-center text-sm">{t("activity.empty")}</p>
      ) : (
        <ColumnChart
          data={days}
          label={t("activity.label", { days: data.days })}
          testId="decks-activity-chart"
          color="var(--chart-2)"
          tableLabel={t("table")}
          table={
            <SimpleTable
              head={[t("activity.title"), t("activity.count")]}
              rows={days.map((day) => [day.label, day.value])}
            />
          }
        />
      )}
    </Panel>
  );
}

function BySource({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard");
  const total = data.totals.presentations;
  return (
    <Panel id="decks-by-source" title={t("sources.title")}>
      {data.by_source.length === 0 ? (
        <p className="text-muted text-sm">{t("sources.empty")}</p>
      ) : (
        <BarList
          testId="decks-by-source"
          data={data.by_source.map((row) => ({
            key: row.source,
            label: t(`sources.${row.source}`),
            value: row.presentations,
            valueLabel: `${t("sources.value", { count: row.presentations, opens: row.opens })} · ${sharePercent(row.presentations, total)}%`,
            barClassName: SOURCE_BAR[row.source],
            swatch: true,
          }))}
        />
      )}
    </Panel>
  );
}

function BySubject({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard");
  const locale = useLocale() as Locale;
  return (
    <Panel id="decks-by-subject" title={t("subjects.title")}>
      {data.by_subject.length === 0 ? (
        <p className="text-muted text-sm">{t("subjects.empty")}</p>
      ) : (
        <BarList
          testId="decks-by-subject"
          data={data.by_subject.map((row) => ({
            key: row.slug ?? "free",
            label: row.title
              ? getLocalized(row.title as LocalizedText, locale)
              : (row.slug ?? t("subjects.free")),
            subjectTone: subjectTone(row.slug),
            value: row.presentations,
            valueLabel: t("subjects.value", { count: row.presentations, opens: row.opens }),
          }))}
        />
      )}
    </Panel>
  );
}

function ByGrade({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard");
  return (
    <Panel id="decks-by-grade" title={t("grades.title")} className="lg:col-span-2">
      <ColumnChart
        data={data.by_grade.map((row) => ({
          key: String(row.grade),
          value: row.presentations,
          axisLabel: String(row.grade),
          tooltip: t("grades.tooltip", {
            grade: row.grade,
            count: row.presentations,
            opens: row.opens,
          }),
        }))}
        label={t("grades.title")}
        testId="decks-by-grade"
        color="var(--chart-2)"
        tableLabel={t("table")}
        table={
          <SimpleTable
            head={[t("grades.title"), t("grades.count")]}
            rows={data.by_grade.map((row) => [
              t("grades.grade", { grade: row.grade }),
              row.presentations,
            ])}
          />
        }
      />
    </Panel>
  );
}

/** Taqdimot qatori (eng ko'p ochilganlar, e'tibor talab qiladiganlar): bosilsa ko'rish oynasi. */
function DeckRow({
  row,
  onOpen,
  badge,
  value,
}: {
  row: DeckDashboardRow;
  onOpen: Open;
  badge?: ReactNode;
  value: ReactNode;
}) {
  const t = useTranslations("templateDecks.admin");
  const locale = useLocale() as Locale;
  const subject = row.subject_title
    ? getLocalized(row.subject_title as LocalizedText, locale)
    : row.subject;
  const book = row.book_title ? getLocalized(row.book_title as LocalizedText, locale) : null;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(row.id)}
        className="hover:bg-subtle focus-visible:ring-ring group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left focus-visible:ring-4 focus-visible:outline-none"
        aria-label={`${t("dashboard.top.view")}: ${row.topic}`}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-medium">{row.topic}</span>
          <span className="text-muted truncate text-xs">
            {[subject, t("filters.gradeValue", { grade: row.grade }), book ?? t("row.free")]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        {badge}
        <span className="text-muted shrink-0 text-sm tabular-nums">{value}</span>
        <ChevronRight
          aria-hidden
          className="text-faint group-hover:text-link size-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </button>
    </li>
  );
}

function TopDecks({ data, onOpen }: { data: DeckDashboard; onOpen: Open }) {
  const t = useTranslations("templateDecks.admin.dashboard.top");
  return (
    <Panel id="decks-top" title={t("title")} subtitle={t("subtitle")} className="lg:col-span-2">
      {data.top.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <ol className="divide-border -mx-2 flex flex-col divide-y" data-testid="decks-top">
          {data.top.map((row) => (
            <DeckRow
              key={row.id}
              row={row}
              onOpen={onOpen}
              value={
                <span className="flex flex-col items-end">
                  <span className="text-foreground font-semibold">
                    {t("opens", { count: row.opens })}
                  </span>
                  <span className="text-xs">{t("learners", { count: row.learners })}</span>
                </span>
              }
            />
          ))}
        </ol>
      )}
    </Panel>
  );
}

const ATTENTION_VISIBLE = 6;

function Attention({ data, onOpen }: { data: DeckDashboard; onOpen: Open }) {
  const t = useTranslations("templateDecks.admin.dashboard.attention");
  const [all, setAll] = useState(false);
  const rows = all ? data.attention : data.attention.slice(0, ATTENTION_VISIBLE);
  return (
    <Panel id="decks-attention" title={t("title")} subtitle={t("subtitle")}>
      {data.attention.length === 0 ? (
        <p className="text-success flex items-center gap-2 text-sm">
          <CheckCircle2 className="size-4" aria-hidden />
          {t("empty")}
        </p>
      ) : (
        <ul className="divide-border -mx-2 flex flex-col divide-y" data-testid="decks-attention">
          {rows.map((row) => (
            <DeckRow
              key={row.id}
              row={row}
              onOpen={onOpen}
              badge={
                <Badge variant={row.problem === "draft" ? "accent" : "danger"}>
                  {t(`problems.${row.problem}`)}
                </Badge>
              }
              value={null}
            />
          ))}
        </ul>
      )}
      <MoreButton
        hidden={data.attention.length - ATTENTION_VISIBLE}
        expanded={all}
        onToggle={() => setAll((value) => !value)}
      />
    </Panel>
  );
}

function Meter({ value, total, className }: { value: number; total: number; className?: string }) {
  return (
    <span aria-hidden className={cn("bg-subtle h-2 overflow-hidden rounded-full", className)}>
      <span
        className="bg-primary-600 block h-full rounded-full"
        style={{ width: `${sharePercent(value, total)}%` }}
      />
    </span>
  );
}

function GradeCoverage({ grade }: { grade: DeckCoverageGrade }) {
  const t = useTranslations("templateDecks.admin.dashboard.coverage");
  const locale = useLocale() as Locale;
  return (
    <details className="border-border group rounded-lg border" data-testid="decks-coverage-grade">
      <summary className="hover:bg-subtle flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
        />
        <span className="w-20 shrink-0 font-semibold">{t("grade", { grade: grade.grade })}</span>
        <span className="text-muted hidden w-28 shrink-0 text-sm sm:block">
          {t("books", { count: grade.books.length })}
        </span>
        <Meter value={grade.covered} total={grade.chapters} className="flex-1" />
        <span className="w-32 shrink-0 text-right text-sm tabular-nums">
          {t("value", { covered: grade.covered, chapters: grade.chapters })}
        </span>
      </summary>
      <ul className="divide-border flex flex-col divide-y px-3 pb-2">
        {grade.books.map((book) => (
          <li
            key={book.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 pl-7 text-sm"
          >
            <span className="min-w-0 flex-1">
              <span className="font-medium">
                {getLocalized(book.title as LocalizedText, locale)}
              </span>
              <span className="text-muted">
                {" · "}
                {getLocalized(book.subject_title as LocalizedText, locale)}
              </span>
              {book.status !== "published" && (
                <Badge variant="accent" className="ml-2">
                  {t("draftBook")}
                </Badge>
              )}
            </span>
            <Meter value={book.covered} total={book.chapters} className="w-full sm:w-40" />
            <span className="w-32 text-right tabular-nums">
              {t("value", { covered: book.covered, chapters: book.chapters })}
            </span>
            <span className="text-muted w-24 text-right text-xs">
              {t("published", { count: book.published })}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Coverage({ data }: { data: DeckDashboard }) {
  const t = useTranslations("templateDecks.admin.dashboard.coverage");
  return (
    <Panel
      id="decks-coverage"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-3"
    >
      {data.coverage.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-2" data-testid="decks-coverage">
          {data.coverage.map((grade) => (
            <GradeCoverage key={grade.grade} grade={grade} />
          ))}
        </div>
      )}
    </Panel>
  );
}

/** Dashboard qatoridan ochilgan taqdimot: admin ma'lumoti so'ralib, ko'rish oynasi ochiladi. */
function PreviewById({ id, onClose }: { id: string | null; onClose: () => void }) {
  const deck = useQuery({
    queryKey: [...deckKeys.admin, "detail", id],
    queryFn: () => getTemplateDecksAdminApi().get(id!),
    enabled: id !== null,
  });
  return <DeckPreviewDialog deck={id && deck.data ? deck.data : null} onClose={onClose} />;
}

/**
 * «Taqdimotlar → Analitika»: davr (7/30/90 kun), ko'rsatkichlar, kunlik ochilishlar, turlar,
 * fanlar, sinflar, eng ko'p ochilganlar, e'tibor talab qiladiganlar va darsliklar qamrovi
 * (sinf → darslik; mundarija mavzularining nechtasida taqdimot bor).
 */
export function DecksDashboard({ nav }: { nav?: ReactNode }) {
  const t = useTranslations("templateDecks.admin");
  const [days, setDays] = useState<DeckDashboardPeriod>(30);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, error, isPending, refetch } = useQuery(deckQueries.dashboard(days));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("dashboard.title")} description={t("decks.lead")} />
      {nav}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("dashboard.period")} className="flex gap-2">
          {PERIODS.map((period) => (
            <Chip key={period} selected={days === period} onClick={() => setDays(period)}>
              {t("dashboard.lastDays", { days: period })}
            </Chip>
          ))}
        </div>
        <p className="text-muted max-w-xl text-sm">{t("dashboard.note")}</p>
      </div>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-4" aria-busy>
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : data.totals.presentations === 0 && data.coverage.length === 0 ? (
        <EmptyState icon={Presentation}>{t("dashboard.empty")}</EmptyState>
      ) : (
        <div className="flex flex-col gap-4" data-testid="decks-dashboard">
          <Kpis data={data} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Activity data={data} />
            <BySource data={data} />
            <TopDecks data={data} onOpen={setOpenId} />
            <Attention data={data} onOpen={setOpenId} />
            <BySubject data={data} />
            <ByGrade data={data} />
            <Coverage data={data} />
          </div>
        </div>
      )}
      <PreviewById id={openId} onClose={() => setOpenId(null)} />
    </div>
  );
}

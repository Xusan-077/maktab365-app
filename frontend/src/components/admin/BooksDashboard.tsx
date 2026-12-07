"use client";

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Download,
  FileText,
  MousePointerClick,
  Users,
} from "lucide-react";
import { subjectTone } from "@/lib/games/subject-tone";
import { useLocale, useTranslations } from "next-intl";
import { BarList, ColumnChart } from "@/components/admin/games/DashboardCharts";
import { Kpi, MoreButton, Panel, SimpleTable } from "@/components/admin/games/DashboardParts";
import { ChartTable, LineChart, SeriesLegend } from "@/components/admin/overview/OverviewCharts";
import { QueryError } from "@/components/admin/QueryError";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Chip } from "@/components/ui/Chip";
import { Skeleton } from "@/components/ui/Skeleton";
import { sharePercent } from "@/lib/admin/game-dashboard";
import { adminQueries } from "@/lib/admin/queries";
import { adminLibraryBookPath, adminPdfBookPath } from "@/lib/admin/routes";
import type {
  BooksCoverageGrade,
  BooksDashboard as Dashboard,
  BooksDashboardBook,
  BooksDashboardPeriod,
} from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import type { LocalizedText } from "@/types/i18n";

const PERIODS: readonly BooksDashboardPeriod[] = [7, 30, 90];
const NS = "admin.booksDashboard";

function Kpis({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.kpi`);
  const { totals } = data;
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Kpi
        icon={BookOpen}
        label={t("textbooks")}
        value={totals.textbooks}
        hint={t("textbooksHint", { published: totals.published, draft: totals.draft })}
        color="var(--chart-1)"
        testId="kpi-textbooks"
      />
      <Kpi
        icon={FileText}
        label={t("pages")}
        value={totals.pages}
        hint={t("pagesHint")}
        testId="kpi-pages"
      />
      <Kpi
        icon={MousePointerClick}
        label={t("opens")}
        value={totals.opens}
        hint={t("opensHint", { pages: totals.page_views, never: totals.never_opened })}
        color="var(--chart-1)"
        testId="kpi-opens"
      />
      <Kpi
        icon={Download}
        label={t("downloads")}
        value={totals.downloads}
        hint={t("downloadsHint", { total: totals.all_time_downloads })}
        color="var(--chart-4)"
        testId="kpi-downloads"
      />
      <Kpi
        icon={Users}
        label={t("readers")}
        value={totals.readers}
        hint={t("readersHint", { finished: totals.finished, bookmarks: totals.bookmarks })}
        color="var(--chart-5)"
        testId="kpi-readers"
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

const ACTIVITY = [
  { key: "opens", color: "var(--chart-1)" },
  { key: "downloads", color: "var(--chart-4)" },
] as const;

/** Kunlik ochilish va yuklab olish: bitta o'q, legenda seriyani yashiradi/ko'rsatadi. */
function Activity({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.activity`);
  const tc = useTranslations(NS);
  const tk = useTranslations(`${NS}.kpi`);
  const locale = useLocale() as Locale;
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const labels = data.daily.map((day) => formatDate(day.day, locale, "dayMonth"));
  const name = (key: (typeof ACTIVITY)[number]["key"]) => tk(key);
  const toggle = (key: string) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else if (ACTIVITY.length - next.size > 1) next.add(key);
      return next;
    });
  return (
    <Panel
      id="books-activity"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-2"
    >
      {data.totals.opens === 0 && data.totals.downloads === 0 ? (
        <p className="text-muted py-10 text-center text-sm">{t("empty")}</p>
      ) : (
        <>
          <SeriesLegend
            label={t("title")}
            hidden={hidden}
            onToggle={toggle}
            items={ACTIVITY.map((series) => ({
              key: series.key,
              label: name(series.key),
              color: series.color,
              total: data.totals[series.key],
            }))}
          />
          <LineChart
            label={t("label", { days: data.days })}
            labels={labels}
            axisEvery={data.days <= 7 ? 1 : data.days <= 30 ? 5 : 15}
            testId="books-activity-chart"
            series={ACTIVITY.filter((series) => !hidden.has(series.key)).map((series) => ({
              key: series.key,
              label: name(series.key),
              color: series.color,
              values: data.daily.map((day) => day[series.key]),
            }))}
          />
          <ChartTable
            summary={tc("table")}
            head={[t("title"), name("opens"), name("downloads")]}
            rows={data.daily.map((day, i) => [labels[i], day.opens, day.downloads])}
          />
        </>
      )}
    </Panel>
  );
}

function BySubject({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.subjects`);
  const locale = useLocale() as Locale;
  return (
    <Panel id="books-by-subject" title={t("title")} subtitle={t("subtitle")}>
      {data.by_subject.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <BarList
          testId="books-by-subject"
          data={data.by_subject.slice(0, 10).map((row) => ({
            key: row.slug,
            label: getLocalized(row.title as LocalizedText, locale),
            subjectTone: subjectTone(row.slug),
            value: row.opens,
            valueLabel: t("value", {
              books: row.books,
              opens: row.opens,
              downloads: row.downloads,
            }),
          }))}
        />
      )}
    </Panel>
  );
}

/** Darslik qatori: bosilsa tahrirlash sahifasi. */
function BookRow({
  book,
  badges,
  value,
}: {
  book: BooksDashboardBook;
  badges?: ReactNode;
  value?: ReactNode;
}) {
  const t = useTranslations(NS);
  const locale = useLocale() as Locale;
  const title = getLocalized(book.title as LocalizedText, locale);
  return (
    <li>
      <Link
        href={adminPdfBookPath(book.id)}
        aria-label={t("openBook", { title })}
        className="hover:bg-subtle focus-visible:ring-ring group flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left focus-visible:ring-4 focus-visible:outline-none"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-medium">{title}</span>
          <span className="text-muted truncate text-xs">
            {getLocalized(book.subject_title as LocalizedText, locale)}
            {" · "}
            {t("grade", { grade: book.grade })}
          </span>
          {badges && <span className="flex flex-wrap gap-1">{badges}</span>}
        </span>
        {value && <span className="text-muted shrink-0 text-sm tabular-nums">{value}</span>}
        <ChevronRight
          aria-hidden
          className="text-faint group-hover:text-link size-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </li>
  );
}

function TopBooks({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.top`);
  return (
    <Panel id="books-top" title={t("title")} subtitle={t("subtitle")} className="lg:col-span-2">
      {data.top_books.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <ol className="divide-border -mx-2 flex flex-col divide-y" data-testid="books-top">
          {data.top_books.map((book) => (
            <BookRow
              key={book.id}
              book={book}
              value={
                <span className="flex flex-col items-end">
                  <span className="text-foreground font-semibold">
                    {t("opens", { count: book.opens })}
                  </span>
                  <span className="text-xs">
                    {t("details", {
                      downloads: book.downloads,
                      readers: book.readers,
                      finished: book.finished,
                    })}
                  </span>
                </span>
              }
            />
          ))}
        </ol>
      )}
    </Panel>
  );
}

const BLOCKING = new Set(["no_file", "draft", "no_toc", "no_text_layer"]);

const ATTENTION_VISIBLE = 6;

function Attention({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.attention`);
  const [all, setAll] = useState(false);
  const rows = all ? data.attention : data.attention.slice(0, ATTENTION_VISIBLE);
  return (
    <Panel id="books-attention" title={t("title")} subtitle={t("subtitle")}>
      {data.attention.length === 0 ? (
        <p className="text-success flex items-center gap-2 text-sm">
          <CheckCircle2 className="size-4" aria-hidden />
          {t("empty")}
        </p>
      ) : (
        <ul className="divide-border -mx-2 flex flex-col divide-y" data-testid="books-attention">
          {rows.map((book) => (
            <BookRow
              key={book.id}
              book={book}
              badges={book.problems.map((problem) => (
                <Badge
                  key={problem}
                  variant={
                    !BLOCKING.has(problem) ? "neutral" : problem === "draft" ? "accent" : "danger"
                  }
                >
                  {t(`problems.${problem}`)}
                </Badge>
              ))}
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

function TopPages({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.pages`);
  const tc = useTranslations(NS);
  const locale = useLocale() as Locale;
  return (
    <Panel id="books-pages" title={t("title")} subtitle={t("subtitle")}>
      {data.top_pages.length === 0 ? (
        <p className="text-muted text-sm">{t("empty")}</p>
      ) : (
        <ol className="flex flex-col gap-2 text-sm" data-testid="books-pages">
          {data.top_pages.map((row) => (
            <li key={`${row.id}-${row.page}`} className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate">
                {getLocalized(row.title as LocalizedText, locale)}
                <span className="text-muted"> · {tc("grade", { grade: row.grade })}</span>
              </span>
              <span className="text-muted shrink-0">{t("page", { page: row.page })}</span>
              <span className="w-16 shrink-0 text-right font-semibold tabular-nums">
                {row.views}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function ByGrade({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.grades`);
  const tc = useTranslations(NS);
  return (
    <Panel
      id="books-by-grade"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-2"
    >
      <ColumnChart
        data={data.by_grade.map((row) => ({
          key: String(row.grade),
          value: row.opens,
          axisLabel: String(row.grade),
          tooltip: t("tooltip", {
            grade: row.grade,
            books: row.books,
            published: row.published,
            opens: row.opens,
          }),
        }))}
        label={t("title")}
        testId="books-by-grade"
        color="var(--chart-1)"
        tableLabel={tc("table")}
        table={
          <SimpleTable
            head={[t("title"), t("count")]}
            rows={data.by_grade.map((row) => [tc("grade", { grade: row.grade }), row.opens])}
          />
        }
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

function GradeCoverage({ grade }: { grade: BooksCoverageGrade }) {
  const t = useTranslations(`${NS}.coverage`);
  const tc = useTranslations(NS);
  const locale = useLocale() as Locale;
  return (
    <details className="border-border group rounded-lg border" data-testid="books-coverage-grade">
      <summary className="hover:bg-subtle flex cursor-pointer list-none items-center gap-3 rounded-lg px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className="text-muted size-4 shrink-0 transition-transform group-open:rotate-90 motion-reduce:transition-none"
        />
        <span className="w-20 shrink-0 font-semibold">{tc("grade", { grade: grade.grade })}</span>
        <Meter value={grade.covered} total={grade.expected} className="flex-1" />
        <span className="w-36 shrink-0 text-right text-sm tabular-nums">
          {t("value", { covered: grade.covered, expected: grade.expected })}
        </span>
      </summary>
      {grade.subjects.length === 0 ? (
        <p className="text-muted px-10 pb-3 text-sm">{t("noSubjects")}</p>
      ) : (
        <ul className="flex flex-wrap gap-2 px-3 pt-1 pb-3 pl-10">
          {grade.subjects.map((subject) => (
            <li
              key={subject.slug}
              className={cn(
                "rounded-full border px-3 py-1 text-sm",
                subject.published > 0
                  ? "border-border bg-surface"
                  : "border-danger/40 bg-danger-soft text-danger",
              )}
            >
              {getLocalized(subject.title as LocalizedText, locale)}
              <span className="text-muted ml-1 text-xs">
                {subject.published > 0
                  ? t("books", { count: subject.published })
                  : subject.books > 0
                    ? t("draftOnly")
                    : t("missing")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function Coverage({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.coverage`);
  return (
    <Panel
      id="books-coverage"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-3"
    >
      <div className="flex flex-col gap-2" data-testid="books-coverage">
        {data.coverage.map((grade) => (
          <GradeCoverage key={grade.grade} grade={grade} />
        ))}
      </div>
    </Panel>
  );
}

function Library({ data }: { data: Dashboard }) {
  const t = useTranslations(`${NS}.library`);
  const locale = useLocale() as Locale;
  const { library } = data;
  return (
    <Panel id="books-library" title={t("title")} subtitle={t("subtitle")} className="lg:col-span-3">
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4" data-testid="books-library">
        <Kpi
          icon={BookMarked}
          label={t("total")}
          value={library.total}
          hint={t("totalHint", { published: library.published })}
          testId="kpi-library-total"
        />
        <Kpi
          icon={Users}
          label={t("readers")}
          value={library.readers}
          hint={t("readersHint")}
          color="var(--chart-5)"
          testId="kpi-library-readers"
        />
        <Kpi
          icon={BookOpen}
          label={t("bookmarks")}
          value={library.bookmarks}
          hint={t("bookmarksHint")}
          color="var(--chart-4)"
          testId="kpi-library-bookmarks"
        />
        <Kpi
          icon={FileText}
          label={t("types")}
          value={library.by_type.length}
          hint={t("typesHint")}
          testId="kpi-library-types"
        />
      </dl>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("byType")}</h3>
          {library.by_type.length === 0 ? (
            <p className="text-muted text-sm">{t("empty")}</p>
          ) : (
            <BarList
              data={library.by_type.map((row) => ({
                key: row.id ?? "none",
                label: row.name ? getLocalized(row.name as LocalizedText, locale) : t("noType"),
                value: row.books,
                valueLabel: t("typeValue", { books: row.books, published: row.published }),
              }))}
            />
          )}
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("byLanguage")}</h3>
          {library.by_language.length === 0 ? (
            <p className="text-muted text-sm">{t("empty")}</p>
          ) : (
            <BarList
              data={library.by_language.map((row) => ({
                key: row.language,
                label: t.has(`languages.${row.language}`)
                  ? t(`languages.${row.language}`)
                  : row.language,
                value: row.books,
                valueLabel: `${row.books} · ${sharePercent(row.books, library.total)}%`,
              }))}
            />
          )}
        </section>
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("top")}</h3>
          {library.top.length === 0 ? (
            <p className="text-muted text-sm">{t("topEmpty")}</p>
          ) : (
            <ol className="flex flex-col gap-2 text-sm">
              {library.top.map((book) => (
                <li key={book.id} className="flex items-center gap-3">
                  <Link
                    href={adminLibraryBookPath(book.id)}
                    className="text-link min-w-0 flex-1 truncate underline-offset-4 hover:underline"
                  >
                    {book.title}
                    {book.author && <span className="text-muted"> · {book.author}</span>}
                  </Link>
                  <span className="text-muted shrink-0 tabular-nums">
                    {t("readersCount", { count: book.readers })}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </Panel>
  );
}

/**
 * «Kitoblar → Analitika»: davr (7/30/90 kun), ko'rsatkichlar, kunlik ochilishlar, fanlar va
 * sinflar, eng ko'p o'qilgan darsliklar va betlar, kamchiliklar, sinf × fan qamrovi, Kutubxona.
 */
export function BooksDashboard({ nav }: { nav?: ReactNode }) {
  const t = useTranslations(NS);
  const [days, setDays] = useState<BooksDashboardPeriod>(30);
  const { data, error, isPending, refetch } = useQuery(adminQueries.booksDashboard(days));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      {nav}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("period")} className="flex gap-2">
          {PERIODS.map((period) => (
            <Chip key={period} selected={days === period} onClick={() => setDays(period)}>
              {t("lastDays", { days: period })}
            </Chip>
          ))}
        </div>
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
        <div className="flex flex-col gap-4" data-testid="books-dashboard">
          <Kpis data={data} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Activity data={data} />
            <BySubject data={data} />
            <TopBooks data={data} />
            <Attention data={data} />
            <ByGrade data={data} />
            <TopPages data={data} />
            <Coverage data={data} />
            <Library data={data} />
          </div>
        </div>
      )}
    </div>
  );
}

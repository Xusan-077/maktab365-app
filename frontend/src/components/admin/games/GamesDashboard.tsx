"use client";

import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Gamepad2,
  ListChecks,
  Loader2,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { QueryError } from "@/components/admin/QueryError";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { getAdminApi } from "@/lib/admin/api";
import {
  bookTopicTotal,
  durationParts,
  filterCoverage,
  filterTopics,
  gradeSummary,
  sharePercent,
  topicHasGame,
  type CoverageBook,
  type CoverageGrade,
  type CoverageTopic,
} from "@/lib/admin/game-dashboard";
import { adminKeys, adminQueries } from "@/lib/admin/queries";
import { adminGameTopicPath } from "@/lib/admin/routes";
import type { AdminGameDashboard, GameDashboardPeriod } from "@/lib/admin/types";
import { GAME_IDS, GAME_KEYS, isGameId } from "@/lib/games/config";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { TopicPagesDialog, type TopicPagesTarget } from "./TopicPagesDialog";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import { BarList, ColumnChart } from "./DashboardCharts";

const PERIODS: readonly GameDashboardPeriod[] = [7, 30, 90];

/** O'yin turi ranglari (identity; tartib qat'iy — validatsiyadan o'tgan: box → wheel → rope). */
const GAME_BAR: Record<"box" | "wheel" | "rope", string> = {
  box: "bg-game-box",
  wheel: "bg-game-wheel",
  rope: "bg-game-rope",
};

function Panel({
  id,
  title,
  subtitle,
  action,
  className,
  children,
}: {
  id: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "border-border bg-surface flex min-w-0 flex-col gap-4 rounded-xl border p-4 sm:p-5",
        className,
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id={id} className="text-lg font-semibold">
            {title}
          </h2>
          {subtitle && <p className="text-muted text-sm">{subtitle}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
  testId,
}: {
  icon: typeof Users;
  label: string;
  value: ReactNode;
  hint: ReactNode;
  tone?: "neutral" | "danger" | "success";
  testId: string;
}) {
  return (
    <div
      className="border-border bg-surface flex flex-col gap-2 rounded-xl border p-4"
      data-testid={testId}
    >
      <dt className="text-muted flex items-center gap-2 text-sm">
        <Icon
          aria-hidden
          className={cn(
            "size-4",
            tone === "danger" && "text-danger",
            tone === "success" && "text-success",
          )}
        />
        {label}
      </dt>
      <dd className="flex flex-col gap-0.5">
        <span className="text-2xl font-bold tabular-nums">{value}</span>
        <span
          className={cn(
            "text-sm",
            tone === "danger" ? "text-danger" : tone === "success" ? "text-success" : "text-muted",
          )}
        >
          {hint}
        </span>
      </dd>
    </div>
  );
}

function Kpis({ data }: { data: AdminGameDashboard }) {
  const t = useTranslations("admin.games.dashboard.kpi");
  const { totals } = data;
  const duration =
    totals.avg_duration_seconds === null ? null : durationParts(totals.avg_duration_seconds);
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <Kpi
        icon={Gamepad2}
        label={t("sessions")}
        value={totals.sessions}
        hint={t("sessionsHint", { finished: totals.finished })}
        testId="kpi-sessions"
      />
      <Kpi
        icon={Users}
        label={t("players")}
        value={totals.players}
        hint={t("playersHint")}
        testId="kpi-players"
      />
      <Kpi
        icon={Clock}
        label={t("duration")}
        value={duration ? t("durationValue", duration) : t("noData")}
        hint={" "}
        testId="kpi-duration"
      />
      <Kpi
        icon={CheckCircle2}
        label={t("topics")}
        value={t("topicsValue", { playable: totals.playable_topics, total: totals.topics })}
        hint={t("topicsHint", { min: data.min_questions })}
        testId="kpi-topics"
      />
      <Kpi
        icon={ListChecks}
        label={t("questions")}
        value={totals.questions}
        hint={t("questionsHint", { active: totals.active_questions })}
        testId="kpi-questions"
      />
      <Kpi
        icon={totals.incomplete_questions > 0 ? AlertTriangle : CheckCircle2}
        label={t("incomplete")}
        value={totals.incomplete_questions}
        hint={totals.incomplete_questions > 0 ? t("incompleteHint") : t("incompleteOk")}
        tone={totals.incomplete_questions > 0 ? "danger" : "success"}
        testId="kpi-incomplete"
      />
    </dl>
  );
}

function SimpleTable({ head, rows }: { head: [string, string]; rows: [string, number][] }) {
  return (
    <table className="w-full text-left text-sm">
      <thead className="text-muted border-border border-b">
        <tr>
          <th className="py-1 pr-4 font-medium">{head[0]}</th>
          <th className="py-1 text-right font-medium">{head[1]}</th>
        </tr>
      </thead>
      <tbody className="divide-border divide-y">
        {rows.map(([label, value]) => (
          <tr key={label}>
            <td className="py-1 pr-4">{label}</td>
            <td className="py-1 text-right tabular-nums">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Activity({ data }: { data: AdminGameDashboard }) {
  const t = useTranslations("admin.games.dashboard");
  const locale = useLocale() as Locale;
  const step = data.days <= 7 ? 1 : data.days <= 30 ? 5 : 15;
  const last = data.daily.length - 1;
  const days = data.daily.map((day, index) => {
    const label = formatDate(day.day, locale, "dayMonth");
    return {
      key: day.day,
      value: day.sessions,
      axisLabel: (last - index) % step === 0 ? label : "",
      tooltip: t("activity.tooltip", { day: label, count: day.sessions }),
      label,
    };
  });
  return (
    <Panel
      id="games-activity"
      title={t("activity.title")}
      subtitle={t("activity.subtitle")}
      className="lg:col-span-2"
    >
      {data.totals.sessions === 0 ? (
        <p className="text-muted py-10 text-center text-sm">{t("activity.empty")}</p>
      ) : (
        <ColumnChart
          data={days}
          label={t("activity.label", { days: data.days })}
          testId="games-activity-chart"
          tableLabel={t("table")}
          table={
            <SimpleTable
              head={[t("activity.title"), t("kpi.sessions")]}
              rows={days.map((day) => [day.label, day.value])}
            />
          }
        />
      )}
    </Panel>
  );
}

function ByGame({ data }: { data: AdminGameDashboard }) {
  const t = useTranslations("admin.games.dashboard");
  const tGames = useTranslations("games.list");
  const counts = new Map(data.by_game.map((row) => [row.game_type, row.sessions]));
  const total = data.totals.sessions;
  const ids = [
    ...GAME_IDS,
    ...data.by_game.map((row) => row.game_type).filter((id) => !isGameId(id)),
  ];
  return (
    <Panel id="games-by-game" title={t("games.title")}>
      <BarList
        testId="games-by-game"
        data={ids.map((id) => {
          const value = counts.get(id) ?? 0;
          const key = isGameId(id) ? GAME_KEYS[id] : null;
          return {
            key: id,
            label: key ? tGames(`${key}.name`) : id,
            value,
            valueLabel: `${t("plays", { count: value })} · ${t("share", { percent: sharePercent(value, total) })}`,
            barClassName: key ? GAME_BAR[key] : "bg-muted",
            swatch: true,
          };
        })}
      />
    </Panel>
  );
}

function BySubject({ data }: { data: AdminGameDashboard }) {
  const t = useTranslations("admin.games.dashboard");
  const locale = useLocale() as Locale;
  const total = data.totals.sessions;
  return (
    <Panel id="games-by-subject" title={t("subjects.title")}>
      {data.by_subject.length === 0 ? (
        <p className="text-muted text-sm">{t("subjects.empty")}</p>
      ) : (
        <BarList
          testId="games-by-subject"
          data={data.by_subject.map((row) => ({
            key: row.slug ?? "free",
            label: row.title ? getLocalized(row.title, locale) : t("subjects.free"),
            value: row.sessions,
            valueLabel: `${t("plays", { count: row.sessions })} · ${t("share", { percent: sharePercent(row.sessions, total) })}`,
          }))}
        />
      )}
    </Panel>
  );
}

function ByGrade({ data }: { data: AdminGameDashboard }) {
  const t = useTranslations("admin.games.dashboard");
  const grades = data.by_grade.map((row) => ({
    key: String(row.grade),
    value: row.sessions,
    axisLabel: String(row.grade),
    tooltip: t("grades.tooltip", { grade: row.grade, count: row.sessions }),
  }));
  return (
    <Panel id="games-by-grade" title={t("grades.title")}>
      <ColumnChart
        data={grades}
        label={t("grades.title")}
        testId="games-by-grade"
        tableLabel={t("table")}
        table={
          <SimpleTable
            head={[t("grades.title"), t("kpi.sessions")]}
            rows={data.by_grade.map((row) => [
              t("grades.grade", { grade: row.grade }),
              row.sessions,
            ])}
          />
        }
      />
    </Panel>
  );
}

function TopTopics({ data, returnTo }: { data: AdminGameDashboard; returnTo: string }) {
  const t = useTranslations("admin.games.dashboard");
  const locale = useLocale() as Locale;
  return (
    <Panel id="games-top" title={t("top.title")}>
      {data.top_topics.length === 0 ? (
        <p className="text-muted text-sm">{t("top.empty")}</p>
      ) : (
        <ol className="divide-border flex flex-col divide-y" data-testid="games-top-topics">
          {data.top_topics.map((topic, index) => (
            <li key={topic.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="text-muted w-5 shrink-0 text-right tabular-nums">{index + 1}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <Link
                  href={adminGameTopicPath(topic.id, returnTo)}
                  className="text-foreground hover:text-link truncate font-medium"
                >
                  {topic.title}
                </Link>
                <span className="text-muted truncate text-xs">
                  {[
                    topic.grade ? t("grades.grade", { grade: topic.grade }) : null,
                    topic.subject ? getLocalized(topic.subject, locale) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{topic.sessions}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

/**
 * O'yin mavzusi hali yaratilmagan darslik bo'limi: bosilganda mavzu yaratiladi (id — bo'lim id'si,
 * mavjud bo'lsa backend o'shani qaytaradi) va mavzu sahifasiga o'tiladi.
 */
function AddTopicButton({ topic, returnTo }: { topic: CoverageTopic; returnTo: string }) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const router = useRouter();
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: () => getAdminApi().createGameTopic({ chapter_id: topic.id }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.gameTopicsAll() });
      router.push(adminGameTopicPath(created.id, returnTo));
    },
  });
  return (
    <button
      type="button"
      onClick={() => create.mutate()}
      disabled={create.isPending}
      aria-label={t("add", { topic: topic.title })}
      className="hover:text-link inline-flex items-center gap-1.5 text-left underline-offset-4 hover:underline disabled:opacity-60"
    >
      {create.isPending ? (
        <Loader2 aria-hidden className="size-3.5 shrink-0 animate-spin" />
      ) : (
        <Plus aria-hidden className="size-3.5 shrink-0" />
      )}
      {topic.title}
    </button>
  );
}

function TopicsTable({
  topics,
  bookId,
  minQuestions,
  returnTo,
}: {
  topics: CoverageTopic[];
  /** Darslik id'si (erkin mavzularda `null` — darslikda ochish yo'q). */
  bookId: string | null;
  minQuestions: number;
  returnTo: string;
}) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const [pages, setPages] = useState<TopicPagesTarget | null>(null);
  return (
    <div className="border-border overflow-x-auto rounded-lg border">
      <TopicPagesDialog target={pages} onClose={() => setPages(null)} />
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-subtle text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">{t("topic")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("questions")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("active")}</th>
            <th className="px-3 py-2 font-medium">{t("incomplete")}</th>
            <th className="px-3 py-2 text-right font-medium">{t("plays")}</th>
            <th className="px-3 py-2 font-medium">{t("status")}</th>
            {bookId && (
              <th className="px-3 py-2">
                <span className="sr-only">{t("openPagesShort")}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="divide-border divide-y">
          {topics.map((topic) => {
            const missing = Math.max(0, minQuestions - topic.active_questions);
            const hasGame = topicHasGame(topic);
            return (
              <tr
                key={topic.id}
                data-testid="coverage-topic"
                data-game={hasGame ? "yes" : "no"}
                className={cn(!hasGame && "bg-border/45 text-muted")}
              >
                <td
                  className={cn(
                    "border-l-4 py-2 pr-3",
                    hasGame ? "border-l-success" : "border-l-muted/40",
                    topic.level > 0 ? "pl-8" : "pl-3",
                  )}
                >
                  {topic.has_topic ? (
                    <Link
                      href={adminGameTopicPath(topic.id, returnTo)}
                      aria-label={t("open", { topic: topic.title })}
                      className={cn(
                        "underline-offset-4 hover:underline",
                        hasGame ? "text-link" : "text-muted",
                        topic.level === 0 && "font-medium",
                      )}
                    >
                      {topic.title}
                    </Link>
                  ) : (
                    <AddTopicButton topic={topic} returnTo={returnTo} />
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{topic.questions}</td>
                <td className="px-3 py-2 text-right tabular-nums">{topic.active_questions}</td>
                <td className="px-3 py-2">
                  {!hasGame ? (
                    <span aria-hidden>—</span>
                  ) : topic.incomplete_questions > 0 ? (
                    <Badge variant="danger" className="gap-1">
                      <AlertTriangle aria-hidden className="size-3" />
                      {t("incompleteBadge", { count: topic.incomplete_questions })}
                    </Badge>
                  ) : (
                    <span className="text-muted inline-flex items-center gap-1">
                      <CheckCircle2 aria-hidden className="text-success size-3.5" />
                      {t("complete")}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{topic.sessions}</td>
                <td className="px-3 py-2">
                  {!hasGame ? (
                    <Badge variant="neutral">{t("noGame")}</Badge>
                  ) : topic.playable ? (
                    <Badge variant="success">{t("playable")}</Badge>
                  ) : (
                    <Badge variant="neutral">
                      {missing > 0 ? t("needs", { count: missing }) : t("notPlayable")}
                    </Badge>
                  )}
                </td>
                {bookId && (
                  <td className="px-2 py-1 text-right">
                    {topic.page !== null && topic.end_page !== null && (
                      <button
                        type="button"
                        onClick={() =>
                          setPages({
                            bookId,
                            title: topic.title,
                            page: topic.page ?? 1,
                            endPage: topic.end_page ?? topic.page ?? 1,
                          })
                        }
                        aria-label={t("openPages", { topic: topic.title })}
                        title={t("openPagesShort")}
                        data-testid="coverage-open-pages"
                        className="text-muted hover:bg-subtle hover:text-foreground inline-flex size-9 items-center justify-center rounded-lg transition-colors"
                      >
                        <FileText aria-hidden className="size-4" />
                      </button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Darslik mavzulari — faqat ochiq paytda so'raladi (keyin keshdan). */
function BookTopics({
  book,
  grade,
  days,
  onlyProblems,
  minQuestions,
  returnTo,
}: {
  book: CoverageBook;
  grade: number;
  days: GameDashboardPeriod;
  onlyProblems: boolean;
  minQuestions: number;
  returnTo: string;
}) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const { data, error, isPending, refetch } = useQuery(
    adminQueries.gameDashboardTopics(days, grade, book.id),
  );
  if (error) return <QueryError error={error} onRetry={() => void refetch()} />;
  if (isPending) {
    return (
      <div className="flex flex-col gap-2" aria-busy data-testid="coverage-book-loading">
        <Skeleton className="h-8 w-full rounded-lg" />
        <Skeleton className="h-8 w-full rounded-lg" />
        <Skeleton className="h-8 w-2/3 rounded-lg" />
      </div>
    );
  }
  const topics = filterTopics(data, onlyProblems);
  if (topics.length === 0) {
    return (
      <p className="text-muted py-2 text-sm">
        {onlyProblems ? t("emptyBookProblems") : t("emptyBook")}
      </p>
    );
  }
  return (
    <TopicsTable topics={topics} bookId={book.id} minQuestions={minQuestions} returnTo={returnTo} />
  );
}

function BookCoverage({
  book,
  grade,
  days,
  onlyProblems,
  minQuestions,
  returnTo,
}: {
  book: CoverageBook;
  grade: number;
  days: GameDashboardPeriod;
  onlyProblems: boolean;
  minQuestions: number;
  returnTo: string;
}) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const Icon = book.id ? BookOpen : Sparkles;
  return (
    <details
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="border-border rounded-lg border"
      data-testid="coverage-book"
    >
      <summary className="hover:bg-subtle flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden
          className={cn("text-muted size-4 shrink-0 transition-transform", open && "rotate-90")}
        />
        <Icon aria-hidden className="text-muted size-4 shrink-0" />
        <h4 className="font-semibold">
          {book.title ? getLocalized(book.title, locale) : t("free")}
        </h4>
        {book.subject && (
          <span className="text-muted text-sm">{getLocalized(book.subject, locale)}</span>
        )}
        <span className="text-muted text-sm">
          ·{" "}
          {t("gradeSummary", {
            topics: bookTopicTotal(book),
            covered: book.covered_chapters,
            questions: book.questions,
          })}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Badge variant="success">
            {book.playable_topics}/{bookTopicTotal(book)} {t("playable")}
          </Badge>
          {book.incomplete_questions > 0 && (
            <Badge variant="danger">
              {t("incompleteBadge", { count: book.incomplete_questions })}
            </Badge>
          )}
        </span>
      </summary>
      {open && (
        <div className="px-3 pt-1 pb-3">
          <BookTopics
            book={book}
            grade={grade}
            days={days}
            onlyProblems={onlyProblems}
            minQuestions={minQuestions}
            returnTo={returnTo}
          />
        </div>
      )}
    </details>
  );
}

function GradeCoverage({
  grade,
  days,
  onlyProblems,
  minQuestions,
  returnTo,
  open,
}: {
  grade: CoverageGrade;
  days: GameDashboardPeriod;
  onlyProblems: boolean;
  minQuestions: number;
  returnTo: string;
  open: boolean;
}) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const summary = gradeSummary(grade);
  return (
    <details
      open={open}
      className="border-border group rounded-xl border"
      data-testid="coverage-grade"
    >
      <summary className="hover:bg-subtle flex cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-3">
        <h3 className="font-semibold">{t("grade", { grade: grade.grade })}</h3>
        <span className="text-muted text-sm">
          {t("gradeSummary", {
            topics: summary.topics,
            covered: summary.covered,
            questions: summary.questions,
          })}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          <Badge variant="success">
            {summary.playable}/{summary.topics} {t("playable")}
          </Badge>
          {summary.incomplete > 0 && (
            <Badge variant="danger">{t("incompleteBadge", { count: summary.incomplete })}</Badge>
          )}
        </span>
      </summary>
      <div className="flex flex-col gap-2 px-4 pt-1 pb-4">
        {grade.books.map((book) => (
          <BookCoverage
            key={book.id ?? "free"}
            book={book}
            grade={grade.grade}
            days={days}
            onlyProblems={onlyProblems}
            minQuestions={minQuestions}
            returnTo={returnTo}
          />
        ))}
      </div>
    </details>
  );
}

function Coverage({ data, returnTo }: { data: AdminGameDashboard; returnTo: string }) {
  const t = useTranslations("admin.games.dashboard.coverage");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const grades = filterCoverage(data.coverage, onlyProblems);
  return (
    <Panel
      id="games-coverage"
      title={t("title")}
      subtitle={t("subtitle")}
      className="lg:col-span-3"
      action={
        <Switch
          checked={onlyProblems}
          onCheckedChange={setOnlyProblems}
          label={t("onlyProblems")}
          testId="coverage-only-problems"
        />
      }
    >
      {grades.length === 0 ? (
        <p className="text-muted py-6 text-center text-sm">
          {data.coverage.length === 0 ? t("empty") : t("emptyProblems")}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {grades.map((grade) => (
            <GradeCoverage
              key={grade.grade}
              grade={grade}
              days={data.days as GameDashboardPeriod}
              onlyProblems={onlyProblems}
              minQuestions={data.min_questions}
              returnTo={returnTo}
              open={onlyProblems || grades.length === 1}
            />
          ))}
        </div>
      )}
    </Panel>
  );
}

/**
 * Admin «O'yinlar» dashboard'i: davr (7/30/90 kun), ko'rsatkichlar, kunlik faollik, o'yin turlari,
 * fanlar, sinflar, eng ko'p o'ynalgan mavzular va savollar qamrovi (sinf → darslik → mavzu;
 * darslik ochiladi-yopiladi, mavzulari faqat ochilganda so'raladi).
 */
export function GamesDashboard({ nav, returnTo }: { nav?: ReactNode; returnTo: string }) {
  const t = useTranslations("admin.games");
  const [days, setDays] = useState<GameDashboardPeriod>(30);
  const { data, error, isPending, refetch } = useQuery(adminQueries.gameDashboard(days));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      {nav}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("dashboard.period")} className="flex gap-2">
          {PERIODS.map((period) => (
            <Chip key={period} selected={days === period} onClick={() => setDays(period)}>
              {t("dashboard.lastDays", { days: period })}
            </Chip>
          ))}
        </div>
        <p className="text-muted max-w-xl text-sm">{t("dashboard.guestNote")}</p>
      </div>
      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <div className="flex flex-col gap-4" aria-busy>
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : data.totals.topics === 0 && data.totals.sessions === 0 ? (
        <EmptyState icon={Gamepad2}>{t("dashboard.coverage.empty")}</EmptyState>
      ) : (
        <div className="flex flex-col gap-4" data-testid="games-dashboard">
          <Kpis data={data} />
          <div className="grid gap-4 lg:grid-cols-3">
            <Activity data={data} />
            <ByGame data={data} />
            <BySubject data={data} />
            <ByGrade data={data} />
            <TopTopics data={data} returnTo={returnTo} />
            <Coverage data={data} returnTo={returnTo} />
          </div>
        </div>
      )}
    </div>
  );
}

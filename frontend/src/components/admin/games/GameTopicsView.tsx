"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight, Gamepad2, Plus, Search, Sparkles, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Pagination } from "@/components/admin/Pagination";
import { QueryError } from "@/components/admin/QueryError";
import { useDebouncedSearch } from "@/components/admin/useDebouncedSearch";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Skeleton } from "@/components/ui/Skeleton";
import { Select } from "@/components/ui/Select";
import {
  gameTopicsListHref,
  parseGameTopicParams,
  TOPIC_STATUSES,
  topicReadiness,
  withGameTopicFilter,
  type GameTopicListParams,
} from "@/lib/admin/game-topics";
import { adminQueries } from "@/lib/admin/queries";
import { adminGameTopicPath } from "@/lib/admin/routes";
import { PAGE_SIZE, type AdminGameTopic, type GameTopicKind } from "@/lib/admin/types";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { GradeChips } from "./GradeChips";
import { NewGameTopicDialog } from "./NewGameTopicDialog";
import { ReadinessMeter } from "./ReadinessMeter";

type KindFilter = "all" | GameTopicKind;
const ALL = "all";

function TopicRow({ topic, returnTo }: { topic: AdminGameTopic; returnTo: string }) {
  const t = useTranslations("admin.games.row");
  const locale = useLocale() as Locale;
  const readiness = topicReadiness(topic);
  const inactive = topic.question_count - topic.active_question_count;
  const source = topic.textbook
    ? [
        getLocalized(topic.textbook.title, locale),
        topic.chapter_position && topic.page
          ? t("position", { position: topic.chapter_position, page: topic.page })
          : null,
      ]
        .filter(Boolean)
        .join(", ")
    : null;

  return (
    <li>
      <Link
        href={adminGameTopicPath(topic.id, returnTo)}
        className="group border-border bg-surface hover:border-primary-600/40 focus-visible:ring-ring grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3 rounded-xl border p-3 transition-colors focus-visible:ring-2 focus-visible:outline-none sm:gap-x-4 sm:p-4 md:grid-cols-[auto_1fr_14rem_auto]"
      >
        <span
          aria-hidden
          className={cn(
            "flex size-11 items-center justify-center rounded-xl",
            topic.kind === "free"
              ? "bg-accent-soft text-accent-soft-foreground"
              : "bg-primary-soft text-primary-soft-foreground",
          )}
        >
          {topic.kind === "free" ? (
            <Sparkles className="size-5" />
          ) : (
            <BookOpen className="size-5" />
          )}
        </span>
        <span className="flex min-w-0 flex-col gap-1">
          <span className="text-foreground group-hover:text-link line-clamp-2 font-semibold">
            {topic.title}
          </span>
          <span className="text-muted flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className="text-foreground font-medium tabular-nums">
              {t("grade", { grade: topic.grade })}
            </span>
            <span aria-hidden className="text-faint">
              /
            </span>
            <span className="line-clamp-1">{source ?? t("free")}</span>
            {topic.subject && !topic.textbook && (
              <>
                <span aria-hidden className="text-faint">
                  /
                </span>
                <span>{getLocalized(topic.subject.title, locale)}</span>
              </>
            )}
          </span>
          <span className="text-faint text-sm tabular-nums">
            {t("questions", { count: topic.question_count })}
            {inactive > 0 && `, ${t("inactive", { count: inactive })}`}
          </span>
        </span>
        <ReadinessMeter
          {...readiness}
          className="col-span-3 col-start-1 row-start-2 md:col-span-1 md:col-start-3 md:row-start-1"
        />
        <ChevronRight
          aria-hidden
          className="text-faint group-hover:text-link size-5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
        />
      </Link>
    </li>
  );
}

function Filters({
  params,
  update,
}: {
  params: GameTopicListParams;
  update: (patch: Partial<GameTopicListParams>) => void;
}) {
  const t = useTranslations("admin.games");
  const locale = useLocale() as Locale;
  const subjects = useQuery(adminQueries.subjects());
  const subjectOptions = [
    { value: ALL, label: t("filters.allSubjects") },
    ...(subjects.data ?? [])
      .filter(
        (subject) =>
          !params.grade ||
          subject.slug === params.subject ||
          (subject.grades ?? []).includes(params.grade),
      )
      .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) })),
  ];
  const [search, setSearch] = useDebouncedSearch(params.search, (value) =>
    update({ search: value || undefined }),
  );
  return (
    <div role="search" className="flex flex-col gap-3">
      <GradeChips
        label={t("filters.gradesLabel")}
        allLabel={t("filters.allGrades")}
        value={params.grade ?? null}
        onChange={(grade) => update({ grade: grade ?? undefined })}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t("searchLabel")}
            placeholder={t("searchLabel")}
            className="border-input-border bg-surface placeholder:text-muted h-11 w-full rounded-lg border pr-3 pl-10 text-base shadow-xs sm:h-10 sm:text-sm"
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:w-[24rem]">
          <Select
            aria-label={t("filters.subject")}
            value={params.subject ?? ALL}
            options={subjectOptions}
            onChange={(value) => update({ subject: value === ALL ? undefined : value })}
          />
          <Select
            aria-label={t("filters.status")}
            value={params.status ?? ALL}
            options={[
              { value: ALL, label: t("filters.allStatuses") },
              ...TOPIC_STATUSES.map((value) => ({
                value,
                label: t(`filters.statuses.${value}`),
              })),
            ]}
            onChange={(value) =>
              update({
                status: value === ALL ? undefined : (value as (typeof TOPIC_STATUSES)[number]),
              })
            }
          />
        </div>
        <SegmentedControl<KindFilter>
          legend={t("filters.kind")}
          hideLegend
          value={params.kind ?? "all"}
          options={[
            { value: "all", label: t("filters.all") },
            { value: "textbook", label: t("filters.textbook") },
            { value: "free", label: t("filters.free") },
          ]}
          onChange={(kind) => update({ kind: kind === "all" ? undefined : kind })}
        />
      </div>
    </div>
  );
}

/**
 * Admin «O'yinlar» → «Mavzular»: darslik va erkin o'yin mavzulari. Filtrlar URL'da
 * (`?q=&sinf=&fan=&tur=&holat=&sahifa=`, filtrsiz — `?bolim=mavzular`),
 * mavzu sahifasiga o'tishda joriy manzil `?qaytish=` bilan uzatiladi — «Orqaga» shu holatga qaytaradi.
 */
export function GameTopicsView({ nav }: { nav?: ReactNode }) {
  const t = useTranslations("admin.games");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useMemo(() => parseGameTopicParams(searchParams), [searchParams]);
  const [creating, setCreating] = useState(false);
  const query = useQuery(adminQueries.gameTopics(params));
  const here = gameTopicsListHref(pathname, params);
  const navigate = (next: GameTopicListParams) =>
    router.replace(gameTopicsListHref(pathname, next));
  const update = (patch: Partial<GameTopicListParams>) =>
    navigate(withGameTopicFilter(params, patch));
  const filtered = Boolean(
    params.search || params.grade || params.subject || params.kind || params.status,
  );
  const addButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus className="size-4" aria-hidden />
      {t("add")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} action={addButton} />
      {nav}
      <Filters params={params} update={update} />
      {filtered && (
        <div className="-mt-2">
          <Button variant="ghost" size="sm" onClick={() => navigate({})}>
            <X className="size-4" aria-hidden />
            {t("filters.clear")}
          </Button>
        </div>
      )}

      {query.isError ? (
        <QueryError error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <ul className="flex flex-col gap-3" aria-busy>
          {Array.from({ length: 4 }, (_, index) => (
            <li key={index}>
              <Skeleton className="h-24 w-full rounded-xl" />
            </li>
          ))}
        </ul>
      ) : query.data.results.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={Search}
            action={
              <Button variant="secondary" onClick={() => navigate({})}>
                {t("filters.clear")}
              </Button>
            }
          >
            {t("emptyFiltered")}
          </EmptyState>
        ) : (
          <EmptyState icon={Gamepad2} action={addButton}>
            {t("empty")}
          </EmptyState>
        )
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {query.data.results.map((topic) => (
              <TopicRow key={topic.id} topic={topic} returnTo={here} />
            ))}
          </ul>
          <Pagination
            page={params.page ?? 1}
            pageSize={PAGE_SIZE}
            total={query.data.count}
            onPageChange={(page) => navigate({ ...params, page })}
          />
        </>
      )}

      {creating && (
        <NewGameTopicDialog
          open
          onOpenChange={(open) => !open && setCreating(false)}
          returnTo={here}
        />
      )}
    </div>
  );
}

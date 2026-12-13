"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PanelFilterBar } from "@/components/catalog/PanelFilterBar";
import { GameStartModal } from "@/components/games/GameStartModal";
import { GameTopicGroups } from "@/components/games/GameTopicGroups";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import type { GameTopic } from "@/lib/games/api";
import { gamesHref, parseGameFilters, type GameFilters } from "@/lib/games/filters";
import { groupTopicsBySubject } from "@/lib/games/groups";
import { gameQueries } from "@/lib/games/queries";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";

const SEARCH_DEBOUNCE_MS = 300;

interface Props {
  path?: string;
  /** O'quvchi paneli: sinf qat'iy (URL'da emas, Sinf ro'yxati yo'q). */
  grade?: number;
  lead?: string;
}

/** `/ustoz/games`: o'yin mavzulari katalogi (panel uslubi; filtrlar URL'da `?q=&grade=&subject=`). */
export function TeacherGameCatalogView({ path = ROUTES.teacherGameCatalog, grade, lead }: Props) {
  const t = useTranslations("games.page");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = useMemo(() => {
    const parsed = parseGameFilters(searchParams);
    return grade ? { ...parsed, grade } : parsed;
  }, [searchParams, grade]);
  const [pending, startTransition] = useTransition();
  const [active, setActive] = useState<GameTopic | null>(null);

  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filters;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const navigate = (next: GameFilters) => {
    clearTimeout(timer.current);
    startTransition(() =>
      router.replace(gamesHref(grade ? { ...next, grade: undefined } : next, path), {
        scroll: false,
      }),
    );
  };
  const onQueryChange = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const q = value.trim() || undefined;
      if (q !== latest.current.q) navigate({ ...latest.current, q });
    }, SEARCH_DEBOUNCE_MS);
  };
  // URL tashqaridan o'zgarsa (orqaga, tozalash) maydon unga ergashadi.
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    setQuery(filters.q ?? "");
  }

  const facets = useQuery(gameQueries.facets(filters));
  const facetSubjects = facets.data?.subjects;
  const subjectRows = useMemo(() => facetSubjects ?? [], [facetSubjects]);
  const subjects = (
    filters.subject && !subjectRows.some((row) => row.slug === filters.subject)
      ? [...subjectRows, { slug: filters.subject, title: null, count: 0 }]
      : subjectRows
  ).map((row) => ({
    value: row.slug,
    label: row.title ? getLocalized(row.title, locale) : row.slug,
  }));

  const topics = useInfiniteQuery(gameQueries.preview(filters));
  const items = useMemo(
    () => topics.data?.pages.flatMap((page) => page.results) ?? [],
    [topics.data],
  );
  const groups = useMemo(() => groupTopicsBySubject(items), [items]);
  const subjectTotals = useMemo(
    () => new Map(subjectRows.map((row) => [row.slug, row.count])),
    [subjectRows],
  );
  const activeCount = [filters.q, filters.subject, !grade && filters.grade].filter(Boolean).length;
  const failed = topics.isError && items.length === 0;

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={lead ?? t("lead")} />
      <PanelFilterBar
        query={query}
        onQueryChange={onQueryChange}
        searchLabel={t("searchLabel")}
        searchPlaceholder={t("searchPlaceholder")}
        subject={filters.subject}
        grade={filters.grade}
        subjects={subjects}
        onSubjectChange={(subject) => navigate({ ...filters, subject })}
        onGradeChange={grade ? undefined : (next) => navigate({ ...filters, grade: next })}
        activeCount={activeCount}
        onReset={() => {
          setQuery("");
          navigate({});
        }}
        pending={pending}
      />

      {topics.isPending ? (
        <div className="grid items-start gap-5 xl:grid-cols-2" data-testid="game-topics-skeleton">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : failed ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-muted">{t("error")}</p>
          <Button variant="secondary" onClick={() => void topics.refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                navigate({});
              }}
            >
              {t("resetFilters")}
            </Button>
          }
        >
          {t("empty")}
        </EmptyState>
      ) : (
        <>
          <GameTopicGroups
            groups={groups}
            filters={filters}
            totals={subjectTotals}
            onOpen={setActive}
            wide={Boolean(filters.subject) || groups.length === 1}
            className={cn(topics.isPlaceholderData && "opacity-60 transition-opacity")}
          />
          {topics.hasNextPage && (
            <Button
              variant="secondary"
              className="self-center"
              disabled={topics.isFetchingNextPage}
              onClick={() => void topics.fetchNextPage()}
            >
              {topics.isFetchingNextPage ? t("loading") : t("loadMore")}
            </Button>
          )}
        </>
      )}

      <GameStartModal topic={active} onClose={() => setActive(null)} />
    </div>
  );
}

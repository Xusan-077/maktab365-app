"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Presentation, SearchX } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { PanelFilterBar } from "@/components/catalog/PanelFilterBar";
import { PageHeader } from "@/components/layout/PageHeader";
import { PAGE_STACK } from "@/components/layout/containers";
import {
  PresentationCatalogCard,
  PresentationCatalogCardSkeleton,
} from "@/components/presentations/catalog/PresentationCatalogCard";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import {
  catalogHref,
  hasCatalogFilters,
  parseCatalogFilters,
  type PresentationCatalogFilters,
} from "@/lib/presentations/catalog";
import { presentationCatalogQueries } from "@/lib/presentations/catalog-api";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import type { LocalizedText } from "@/types/i18n";

const SEARCH_DEBOUNCE_MS = 300;
const GRID = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3";

const localized = (value: unknown, locale: Locale) =>
  value && typeof value === "object" && "uz" in value
    ? getLocalized(value as LocalizedText, locale)
    : "";

interface Props {
  path?: string;
  /** O'quvchi paneli: sinf qat'iy (URL'da emas, Sinf ro'yxati yo'q). */
  grade?: number;
  lead?: string;
}

/** `/teacher/presentations/catalog`: ochiq taqdimotlar katalogi (panel uslubi; `?q=&sinf=&fan=`). */
export function TeacherPresentationCatalogView({
  path = ROUTES.teacherPresentationCatalog,
  grade,
  lead,
}: Props) {
  const t = useTranslations("presentationsCatalog");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const parsed = parseCatalogFilters(searchParams);
  const filters = grade ? { ...parsed, grade } : parsed;
  const [pending, startTransition] = useTransition();

  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(filters);
  useEffect(() => {
    latest.current = filters;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const navigate = (next: PresentationCatalogFilters) => {
    clearTimeout(timer.current);
    startTransition(() =>
      router.replace(catalogHref(grade ? { ...next, grade: undefined } : next, path), {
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
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    setQuery(filters.q ?? "");
  }

  const facets = useQuery(presentationCatalogQueries.facets(filters));
  const list = useInfiniteQuery(presentationCatalogQueries.list(filters));
  const items = list.data?.pages.flatMap((page) => page.results) ?? [];

  const facetSubjects = facets.data?.subjects ?? [];
  const subjects = (
    filters.subject && !facetSubjects.some((row) => row.slug === filters.subject)
      ? [...facetSubjects, { slug: filters.subject, title: null, count: 0 }]
      : facetSubjects
  ).map((row) => ({ value: row.slug, label: localized(row.title, locale) || row.slug }));

  const filtered = hasCatalogFilters(grade ? parsed : filters);
  const reset = () => {
    setQuery("");
    navigate({});
  };

  return (
    <div className={PAGE_STACK}>
      <PageHeader title={t("title")} description={lead ?? t("lead")} />
      <PanelFilterBar
        query={query}
        onQueryChange={onQueryChange}
        searchLabel={t("search")}
        searchPlaceholder={t("search")}
        subject={filters.subject}
        grade={filters.grade}
        subjects={subjects}
        onSubjectChange={(subject) => navigate({ ...filters, subject })}
        onGradeChange={grade ? undefined : (next) => navigate({ ...filters, grade: next })}
        activeCount={[filters.q, filters.subject, !grade && filters.grade].filter(Boolean).length}
        onReset={reset}
        pending={pending}
      />

      {list.isError && items.length === 0 ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <p className="text-muted">{t("error")}</p>
          <Button variant="secondary" onClick={() => void list.refetch()}>
            {t("retry")}
          </Button>
        </div>
      ) : list.isPending ? (
        <div className={GRID} data-testid="presentations-skeleton">
          {Array.from({ length: 6 }, (_, index) => (
            <PresentationCatalogCardSkeleton key={index} />
          ))}
        </div>
      ) : items.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={SearchX}
            action={
              <Button variant="secondary" onClick={reset}>
                {t("clearAll")}
              </Button>
            }
          >
            {t("empty")}
          </EmptyState>
        ) : (
          <EmptyState icon={Presentation}>{t("none")}</EmptyState>
        )
      ) : (
        <>
          <ul
            className={cn(GRID, list.isPlaceholderData && "opacity-60 transition-opacity")}
            data-testid="presentations-grid"
          >
            {items.map((item) => (
              <li key={item.id}>
                <PresentationCatalogCard item={item} base={grade ? undefined : "ustoz"} />
              </li>
            ))}
          </ul>
          {list.hasNextPage && (
            <Button
              variant="secondary"
              className="self-center"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {t("more")}
            </Button>
          )}
        </>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Presentation, Search, SearchX, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { FilterChip } from "@/components/site/FilterChip";
import { Reveal } from "@/components/ui/reveal";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import {
  CATALOG_QUERY_MAX_LENGTH,
  catalogHref,
  hasCatalogFilters,
  parseCatalogFilters,
  type PresentationCatalogFilters,
} from "@/lib/presentations/catalog";
import { presentationCatalogQueries } from "@/lib/presentations/catalog-api";
import { ROUTES } from "@/lib/utils/routes";
import { cn } from "@/lib/utils/cn";
import type { LocalizedText } from "@/types/i18n";
import {
  PresentationCatalogCard,
  PresentationCatalogCardSkeleton,
} from "./PresentationCatalogCard";

export const SEARCH_DEBOUNCE_MS = 300;

const grid = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3";

const localized = (value: unknown, locale: Locale) =>
  value && typeof value === "object" && "uz" in value
    ? getLocalized(value as LocalizedText, locale)
    : "";

/** Filtr guruhi: nom + gorizontal aylantiriladigan chiplar (mobilda bitta qator). */
function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:gap-4"
    >
      <span className="text-muted w-14 shrink-0 text-xs font-semibold sm:pt-3.5">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function CountBadge({ count, selected }: { count: number; selected: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-1.5 text-xs tabular-nums",
        selected ? "bg-background/20 text-background" : "bg-subtle text-muted",
      )}
    >
      {count}
    </span>
  );
}

/**
 * `/presentations`: darsliklardagi mavzular taqdimotlari. Qidiruv (300 ms), sinf va fan chiplari
 * (faqat taqdimoti borlari, soni bilan) — hammasi URL'da (`?q=&sinf=&fan=`).
 */
export function PresentationsCatalogView({
  basePath = ROUTES.presentations,
}: {
  basePath?: string;
}) {
  const t = useTranslations("presentationsCatalog");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = parseCatalogFilters(searchParams);
  const [, startTransition] = useTransition();

  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const navigate = (next: PresentationCatalogFilters) => {
    clearTimeout(timer.current);
    startTransition(() => router.replace(catalogHref(next, basePath), { scroll: false }));
  };
  const onQueryChange = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => navigate({ ...filters, q: value.trim() || undefined }),
      SEARCH_DEBOUNCE_MS,
    );
  };
  // URL tashqaridan o'zgarsa (orqaga tugmasi, «tozalash») maydon unga ergashadi.
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    setQuery(filters.q ?? "");
  }

  const facets = useQuery(presentationCatalogQueries.facets(filters));
  const list = useInfiniteQuery(presentationCatalogQueries.list(filters));
  const items = list.data?.pages.flatMap((page) => page.results) ?? [];
  const total = list.data?.pages[0]?.count;

  const grades = facets.data?.grades ?? [];
  const subjects = facets.data?.subjects ?? [];
  // URL'dagi tanlov ro'yxatda bo'lmasa ham (0 ta) chip ko'rinib, olib tashlanadigan bo'lsin.
  const gradeRows =
    filters.grade && !grades.some((row) => row.grade === filters.grade)
      ? [...grades, { grade: filters.grade, count: 0 }].sort((a, b) => a.grade - b.grade)
      : grades;
  const subjectRows =
    filters.subject && !subjects.some((row) => row.slug === filters.subject)
      ? [...subjects, { slug: filters.subject, title: null, count: 0 }]
      : subjects;
  const subjectLabel = (slug: string) => {
    const row = subjectRows.find((item) => item.slug === slug);
    return (row && localized(row.title, locale)) || slug;
  };

  const filtered = hasCatalogFilters(filters);

  return (
    <div className="max-w-site mx-auto flex w-full flex-col gap-8 px-4 py-12 sm:px-8 lg:py-20">
      <Reveal immediate>
        <header className="flex flex-col gap-3">
          <span className="border-input-border text-muted inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold">
            <Presentation className="size-4" aria-hidden />
            {facets.data ? t("badge", { count: facets.data.total }) : t("badgeLoading")}
          </span>
          <h1 className="text-3xl font-medium tracking-tight text-balance sm:text-4xl">
            {t("title")}
          </h1>
          <p className="text-muted max-w-2xl text-sm text-pretty sm:text-base">{t("lead")}</p>
        </header>
      </Reveal>

      <Reveal immediate index={1}>
        <section
          aria-label={t("filtersLabel")}
          className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-medium">{t("filtersLabel")}</h2>
            {filtered && (
              <button
                type="button"
                onClick={() => navigate({})}
                className="text-link hover:bg-subtle -mr-2 min-h-9 rounded-md px-2 text-sm font-semibold"
              >
                {t("clearAll")}
              </button>
            )}
          </div>
          <div className="relative">
            <Search
              className="text-muted pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              maxLength={CATALOG_QUERY_MAX_LENGTH}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={t("search")}
              aria-label={t("search")}
              className="border-input-border bg-field focus:ring-ring/40 h-11 w-full rounded-lg border pr-12 pl-12 text-sm outline-none focus:ring-4 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  navigate({ ...filters, q: undefined });
                }}
                aria-label={t("clearSearch")}
                className="text-muted hover:text-foreground hover:bg-subtle absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg"
              >
                <X className="size-4" aria-hidden />
              </button>
            )}
          </div>

          <FilterRow label={t("gradeLabel")}>
            <FilterChip
              selected={!filters.grade}
              onClick={() => navigate({ ...filters, grade: undefined })}
            >
              {t("all")}
            </FilterChip>
            {gradeRows.map((row) => {
              const selected = filters.grade === row.grade;
              return (
                <FilterChip
                  key={row.grade}
                  selected={selected}
                  onClick={() => navigate({ ...filters, grade: selected ? undefined : row.grade })}
                >
                  {t("card.grade", { grade: row.grade })}
                  <CountBadge count={row.count} selected={selected} />
                </FilterChip>
              );
            })}
          </FilterRow>

          <FilterRow label={t("subjectLabel")}>
            <FilterChip
              selected={!filters.subject}
              onClick={() => navigate({ ...filters, subject: undefined })}
            >
              {t("all")}
            </FilterChip>
            {subjectRows.map((row) => {
              const selected = filters.subject === row.slug;
              return (
                <FilterChip
                  key={row.slug}
                  selected={selected}
                  onClick={() => navigate({ ...filters, subject: selected ? undefined : row.slug })}
                >
                  {subjectLabel(row.slug)}
                  <CountBadge count={row.count} selected={selected} />
                </FilterChip>
              );
            })}
          </FilterRow>
        </section>
      </Reveal>

      <section aria-labelledby="presentations-results" className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="presentations-results"
            className="text-lg font-medium tracking-tight"
            aria-live="polite"
          >
            {total === undefined ? t("loading") : t("found", { count: total })}
          </h2>
          {filtered && (
            <div className="flex flex-wrap items-center gap-2">
              {filters.q && (
                <ActiveFilter
                  label={`«${filters.q}»`}
                  removeLabel={t("removeFilter", { name: filters.q })}
                  onRemove={() => navigate({ ...filters, q: undefined })}
                />
              )}
              {filters.grade && (
                <ActiveFilter
                  label={t("card.grade", { grade: filters.grade })}
                  removeLabel={t("removeFilter", {
                    name: t("card.grade", { grade: filters.grade }),
                  })}
                  onRemove={() => navigate({ ...filters, grade: undefined })}
                />
              )}
              {filters.subject && (
                <ActiveFilter
                  label={subjectLabel(filters.subject)}
                  removeLabel={t("removeFilter", { name: subjectLabel(filters.subject) })}
                  onRemove={() => navigate({ ...filters, subject: undefined })}
                />
              )}
            </div>
          )}
        </div>

        {list.isError && items.length === 0 ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-muted">{t("error")}</p>
            <Button variant="secondary" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : list.isPending ? (
          <div className={grid} data-testid="presentations-skeleton">
            {Array.from({ length: 6 }, (_, index) => (
              <PresentationCatalogCardSkeleton key={index} />
            ))}
          </div>
        ) : items.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={SearchX}
              action={
                <Button variant="secondary" onClick={() => navigate({})}>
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
              className={cn(grid, list.isPlaceholderData && "opacity-60 transition-opacity")}
              data-testid="presentations-grid"
            >
              {items.map((item, index) => (
                <li key={item.id}>
                  <Reveal index={index % 3} className="h-full">
                    <PresentationCatalogCard
                      item={item}
                      base={basePath === ROUTES.presentations ? undefined : "ustoz"}
                    />
                  </Reveal>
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
      </section>
    </div>
  );
}

function ActiveFilter({
  label,
  removeLabel,
  onRemove,
}: {
  label: string;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={removeLabel}
      className="border-input-border bg-field hover:bg-subtle focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1 rounded-full border pr-1.5 pl-3 text-sm font-medium transition-colors focus-visible:ring-4 focus-visible:outline-none"
    >
      {label}
      <span className="bg-subtle flex size-5 items-center justify-center rounded-full">
        <X className="size-3" strokeWidth={3} aria-hidden />
      </span>
    </button>
  );
}

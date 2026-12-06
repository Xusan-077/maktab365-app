"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Presentation, Search, SearchX, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { useRouter } from "@/lib/i18n/navigation";
import type { DeckCatalogFilters } from "@/lib/template-decks/api";
import {
  CATALOG_QUERY_MAX_LENGTH,
  deckCatalogHref,
  hasDeckFilters,
  parseDeckFilters,
} from "@/lib/template-decks/catalog";
import { deckQueries } from "@/lib/template-decks/queries";
import type { LocalizedText } from "@/types/i18n";
import { DeckCatalogCard, DeckCatalogCardSkeleton } from "./DeckCatalogCard";

export const SEARCH_DEBOUNCE_MS = 300;
const grid = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3";

const localized = (value: unknown, locale: Locale) =>
  value && typeof value === "object" && "uz" in value
    ? getLocalized(value as LocalizedText, locale)
    : "";

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
    >
      <span className="text-muted w-14 shrink-0 text-sm font-semibold">{label}</span>
      <div className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
        {children}
      </div>
    </div>
  );
}

/** Ochiq katalog: qidiruv (300 ms), sinf va fan chiplari (faqat taqdimoti borlari) — hammasi URL'da. */
export function DeckCatalogView() {
  const t = useTranslations("templateDecks.catalog");
  const tc = useTranslations("templateDecks");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const searchParams = useSearchParams();
  const filters = parseDeckFilters(searchParams);
  const [, startTransition] = useTransition();

  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const navigate = (next: DeckCatalogFilters) => {
    clearTimeout(timer.current);
    startTransition(() => router.replace(deckCatalogHref(next), { scroll: false }));
  };
  const onQueryChange = (value: string) => {
    setQuery(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => navigate({ ...filters, q: value.trim() || undefined }),
      SEARCH_DEBOUNCE_MS,
    );
  };
  const [syncedQ, setSyncedQ] = useState(filters.q);
  if (syncedQ !== filters.q) {
    setSyncedQ(filters.q);
    setQuery(filters.q ?? "");
  }

  const facets = useQuery(deckQueries.facets(filters));
  const list = useInfiniteQuery(deckQueries.list(filters));
  const items = list.data?.pages.flatMap((page) => page.results) ?? [];
  const total = list.data?.pages[0]?.count;

  const grades = facets.data?.grades ?? [];
  const subjects = facets.data?.subjects ?? [];
  const gradeRows =
    filters.grade && !grades.some((row) => row.grade === filters.grade)
      ? [...grades, { grade: filters.grade, count: 0 }].sort((a, b) => a.grade - b.grade)
      : grades;
  const subjectRows =
    filters.subject && !subjects.some((row) => row.slug === filters.subject)
      ? [...subjects, { slug: filters.subject, title: null, count: 0 }]
      : subjects;
  const subjectLabel = (slug: string) =>
    localized(subjectRows.find((row) => row.slug === slug)?.title, locale) || slug;
  const filtered = hasDeckFilters(filters);

  return (
    <div className="max-w-site mx-auto flex w-full flex-col gap-8 px-4 pt-8 pb-20 sm:px-8 sm:pt-12">
      <header className="flex flex-col gap-3">
        <span className="bg-primary-soft text-link inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold">
          <Presentation className="size-4" aria-hidden />
          {t("badge")}
        </span>
        <h1 className="text-[2rem] leading-tight font-extrabold tracking-[-0.02em] text-balance sm:text-[2.5rem]">
          {t("title")}
        </h1>
        <p className="text-muted max-w-2xl text-lg text-pretty">{t("lead")}</p>
      </header>

      <section
        aria-label={t("filtersLabel")}
        className="border-border bg-surface flex flex-col gap-4 rounded-2xl border p-4 sm:p-5"
      >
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
            className="border-border bg-background focus:border-primary-600 focus:ring-ring/30 h-13 w-full rounded-xl border pr-12 pl-12 text-base outline-none focus:ring-4 [&::-webkit-search-cancel-button]:hidden"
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
          <Chip
            selected={!filters.grade}
            onClick={() => navigate({ ...filters, grade: undefined })}
            className="shrink-0"
          >
            {t("all")}
          </Chip>
          {gradeRows.map((row) => {
            const selected = filters.grade === row.grade;
            return (
              <Chip
                key={row.grade}
                selected={selected}
                onClick={() => navigate({ ...filters, grade: selected ? undefined : row.grade })}
                className="shrink-0"
              >
                {tc("card.grade", { grade: row.grade })}
                <span className="text-muted text-xs tabular-nums">{row.count}</span>
              </Chip>
            );
          })}
        </FilterRow>

        <FilterRow label={t("subjectLabel")}>
          <Chip
            selected={!filters.subject}
            onClick={() => navigate({ ...filters, subject: undefined })}
            className="shrink-0"
          >
            {t("all")}
          </Chip>
          {subjectRows.map((row) => {
            const selected = filters.subject === row.slug;
            return (
              <Chip
                key={row.slug}
                selected={selected}
                onClick={() => navigate({ ...filters, subject: selected ? undefined : row.slug })}
                className="shrink-0"
              >
                {subjectLabel(row.slug)}
                <span className="text-muted text-xs tabular-nums">{row.count}</span>
              </Chip>
            );
          })}
        </FilterRow>
      </section>

      <section aria-labelledby="decks-results" className="flex flex-col gap-5">
        <h2 id="decks-results" className="text-lg font-bold" aria-live="polite">
          {total === undefined ? t("loading") : t("found", { count: total })}
        </h2>

        {list.isError && items.length === 0 ? (
          <div role="alert" className="flex flex-col items-start gap-3">
            <p className="text-muted">{t("error")}</p>
            <Button variant="secondary" onClick={() => void list.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : list.isPending ? (
          <div className={grid}>
            {Array.from({ length: 6 }, (_, index) => (
              <DeckCatalogCardSkeleton key={index} />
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
            <ul className={grid} data-testid="decks-grid">
              {items.map((deck) => (
                <li key={deck.id}>
                  <DeckCatalogCard deck={deck} />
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

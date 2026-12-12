"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Select, type SelectOption } from "@/components/ui/Select";
import { useRouter } from "@/lib/i18n/navigation";
import {
  activeFilterCount,
  catalogHref,
  CATALOG_LANGUAGES,
  EMPTY_FILTERS,
  type CatalogFilters as Filters,
  type CatalogLanguage,
} from "@/lib/pdf/catalog-filters";
import { BOOK_KINDS, type BookKind } from "@/lib/pdf/book-kind";
import { SUBJECT_GROUPS, type SubjectGroup } from "@/lib/pdf/grade-groups";
import { cn } from "@/lib/utils/cn";
import { GRADES } from "@/types/catalog";

const ALL = "all";
const SEARCH_DEBOUNCE_MS = 400;

const labelClass = "text-muted text-xs font-semibold tracking-wide uppercase";

/**
 * Katalog filtrlari tepada, bitta qatorda: qidiruv + Fan / Sinf / Yo'nalish / Til ochiladigan
 * ro'yxatlari. Har o'zgarish URL'ga yoziladi (server qayta chizadi). Kichik ekranda qatorlarga
 * o'raladi, ro'yxatlar esa pastdan chiqadigan oynada ochiladi.
 */
export function CatalogFilterBar({
  filters,
  basePath,
  subjects,
}: {
  filters: Filters;
  basePath: string;
  /** `{ value: fan slug'i, label: nomi }` — serverda tilga o'girilgan. */
  subjects: SelectOption[];
}) {
  const t = useTranslations("catalogPage");
  const ts = useTranslations("site");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const push = (next: Filters) =>
    startTransition(() => router.push(catalogHref(basePath, next), { scroll: false }));
  const update = (patch: Partial<Filters>) => push({ ...filters, ...patch });
  const submitQuery = (value: string) => {
    const q = value.trim() || undefined;
    if (q !== filters.q) update({ q });
  };

  const active = activeFilterCount(filters);
  const group = filters.groups[0] ?? ALL;

  const subjectOptions: SelectOption[] = [{ value: ALL, label: t("allSubjects") }, ...subjects];
  const gradeOptions: SelectOption[] = [
    { value: ALL, label: t("allGrades") },
    ...GRADES.map((grade) => ({ value: String(grade), label: ts("gradeLabel", { grade }) })),
  ];
  const groupOptions: SelectOption[] = [
    { value: ALL, label: t("allGroups") },
    ...SUBJECT_GROUPS.map((value) => ({ value, label: ts(`groupName.${value}`) })),
  ];
  const languageOptions: SelectOption[] = [
    { value: ALL, label: t("allLanguages") },
    ...CATALOG_LANGUAGES.map((value) => ({ value, label: ts(`language.${value}`) })),
  ];
  const kindOptions: SelectOption[] = [
    { value: ALL, label: t("allKinds") },
    ...BOOK_KINDS.map((value) => ({ value, label: ts(`bookKind.${value}`) })),
  ];

  return (
    <div
      role="search"
      aria-busy={pending || undefined}
      className={cn(
        "border-border bg-surface flex flex-col gap-4 rounded-2xl border p-4 transition-opacity sm:p-5",
        pending && "opacity-70",
      )}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:gap-4">
        <div className="flex flex-col gap-1.5 xl:w-72 xl:shrink-0">
          <label htmlFor="catalog-q" className={labelClass}>
            {t("searchLabel")}
          </label>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              clearTimeout(timer.current);
              submitQuery(query);
            }}
            className="border-input-border bg-field focus-within:ring-ring/40 flex h-11 items-center gap-2 rounded-lg border px-3 focus-within:ring-4"
          >
            <Search className="text-muted size-4 shrink-0" aria-hidden />
            <input
              id="catalog-q"
              type="search"
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                clearTimeout(timer.current);
                timer.current = setTimeout(() => submitQuery(value), SEARCH_DEBOUNCE_MS);
              }}
              placeholder={t("searchPlaceholder")}
              className="text-foreground placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-sm outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label={t("clearSearch")}
                onClick={() => {
                  clearTimeout(timer.current);
                  setQuery("");
                  submitQuery("");
                }}
                className="text-muted hover:text-foreground hover:bg-subtle flex size-6 items-center justify-center rounded-full"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </form>
        </div>

        <div className="grid min-w-0 flex-1 grid-cols-2 items-end gap-x-3 gap-y-3 md:grid-cols-3 lg:grid-cols-6">
          <Select
            label={<span className={labelClass}>{t("subject")}</span>}
            value={filters.subject ?? ALL}
            options={subjectOptions}
            onChange={(value) => update({ subject: value === ALL ? undefined : value })}
          />
          <Select
            label={<span className={labelClass}>{t("grade")}</span>}
            value={filters.grade ? String(filters.grade) : ALL}
            options={gradeOptions}
            searchable={false}
            onChange={(value) => update({ grade: value === ALL ? undefined : Number(value) })}
          />
          <Select
            label={<span className={labelClass}>{t("group")}</span>}
            value={group}
            options={groupOptions}
            searchable={false}
            onChange={(value) => update({ groups: value === ALL ? [] : [value as SubjectGroup] })}
          />
          <Select
            label={<span className={labelClass}>{t("language")}</span>}
            value={filters.language ?? ALL}
            options={languageOptions}
            searchable={false}
            onChange={(value) =>
              update({ language: value === ALL ? undefined : (value as CatalogLanguage) })
            }
          />
          <Select
            label={<span className={labelClass}>{t("kind")}</span>}
            value={filters.kind ?? ALL}
            options={kindOptions}
            searchable={false}
            onChange={(value) => update({ kind: value === ALL ? undefined : (value as BookKind) })}
          />
          <Select
            label={<span className={labelClass}>{t("sort")}</span>}
            value={filters.sort}
            options={[
              { value: "grade", label: t("sortGrade") },
              { value: "newest", label: t("sortNewest") },
            ]}
            searchable={false}
            onChange={(value) => update({ sort: value as Filters["sort"], page: filters.page })}
          />
        </div>
      </div>

      {active > 0 && (
        <div className="border-border flex items-center justify-between gap-3 border-t pt-3 text-sm">
          <span className="text-muted">{t("filtersWithCount", { count: active })}</span>
          <button
            type="button"
            onClick={() => {
              clearTimeout(timer.current);
              setQuery("");
              push({ ...EMPTY_FILTERS, sort: filters.sort });
            }}
            className="text-muted hover:text-foreground hover:bg-subtle inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 font-medium transition-colors"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {t("reset")}
          </button>
        </div>
      )}
    </div>
  );
}

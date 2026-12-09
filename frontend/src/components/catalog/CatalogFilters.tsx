"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { RotateCcw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/lib/i18n/navigation";
import {
  activeFilterCount,
  catalogHref,
  CATALOG_LANGUAGES,
  EMPTY_FILTERS,
  type CatalogFilters as Filters,
  type CatalogLanguage,
} from "@/lib/pdf/catalog-filters";
import { SUBJECT_GROUPS, type SubjectGroup } from "@/lib/pdf/grade-groups";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import { GRADES } from "@/types/catalog";

export interface CatalogFiltersProps {
  /** Hozirgi (URL'dagi) filtrlar. */
  filters: Filters;
  /** `true` — o'zgarishlar "Natijalarni ko'rsatish" bosilguncha qo'llanmaydi (mobil sheet). */
  deferred?: boolean;
  /** Filtr qo'llangandan keyin (sheet'ni yopish uchun). */
  onApplied?: () => void;
  className?: string;
  /** Katalog sahifasi yo'li (panelda `/ustoz/darsliklar`); standart — ochiq katalog. */
  basePath?: string;
}

const SEARCH_DEBOUNCE_MS = 400;

const section = "border-border flex flex-col gap-2 border-t pt-4";
const legend = "text-muted mb-1 text-xs font-bold tracking-wide uppercase";
const optionRow =
  "has-[:checked]:bg-primary-soft has-[:checked]:text-primary-soft-foreground hover:bg-subtle -mx-2 flex min-h-9 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-[0.9375rem] transition-colors has-[:checked]:font-semibold";
const inputAccent = "accent-brand size-[1.125rem]";

/** Filtr paneli: qidiruv, sinf, yo'nalish (ko'p tanlov), til. Natija URL'ga yoziladi, server qayta chizadi. */
export function CatalogFilters({
  filters,
  deferred = false,
  onApplied,
  className,
  basePath = ROUTES.textbooks,
}: CatalogFiltersProps) {
  const t = useTranslations("catalogPage");
  const ts = useTranslations("site");
  const router = useRouter();
  const languageName = useId();
  const [pending, startTransition] = useTransition();
  const [draft, setDraft] = useState<Filters>(filters);
  const [query, setQuery] = useState(filters.q ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // URL o'zgarsa (chip, "orqaga") panel `key` bilan qayta quriladi (`catalogFiltersKey`).
  useEffect(() => () => clearTimeout(timer.current), []);

  const push = (next: Filters) => {
    startTransition(() => {
      router.push(catalogHref(basePath, next), { scroll: false });
    });
    onApplied?.();
  };
  const update = (patch: Partial<Filters>, immediate = !deferred) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (immediate) push(next);
  };
  const submitQuery = (value: string, immediate = !deferred) => {
    const q = value.trim() || undefined;
    if (q === draft.q) return;
    update({ q }, immediate);
  };

  const toggleGroup = (group: SubjectGroup) =>
    update({
      groups: draft.groups.includes(group)
        ? draft.groups.filter((value) => value !== group)
        : [...draft.groups, group],
    });

  const active = activeFilterCount(draft);
  const reset = () => {
    clearTimeout(timer.current);
    setQuery("");
    setDraft(EMPTY_FILTERS);
    if (!deferred) push(EMPTY_FILTERS);
  };

  return (
    <div
      className={cn("flex flex-col gap-5", pending && "opacity-70 transition-opacity", className)}
      aria-busy={pending || undefined}
    >
      <div className="flex min-h-8 items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-base font-bold">
          {t("filters")}
          {active > 0 && (
            <span
              className="bg-brand inline-flex size-5 items-center justify-center rounded-full text-xs font-bold text-white"
              aria-label={t("filtersWithCount", { count: active })}
            >
              {active}
            </span>
          )}
        </p>
        {active > 0 && (
          <button
            type="button"
            onClick={reset}
            className="text-link hover:bg-subtle -mr-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {t("resetShort")}
          </button>
        )}
      </div>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          clearTimeout(timer.current);
          submitQuery(query, !deferred);
        }}
        className="border-input-border bg-surface focus-within:border-brand flex h-12 items-center gap-2 rounded-[0.875rem] border-[1.5px] px-3.5"
      >
        <label htmlFor="catalog-q" className="text-muted flex">
          <Search className="size-[1.125rem]" role="img" aria-label={t("searchLabel")} />
        </label>
        <input
          id="catalog-q"
          type="search"
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            clearTimeout(timer.current);
            if (!deferred) {
              timer.current = setTimeout(() => submitQuery(value), SEARCH_DEBOUNCE_MS);
            }
          }}
          onBlur={() => deferred && submitQuery(query, false)}
          placeholder={t("searchPlaceholder")}
          className="text-foreground placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label={t("clearSearch")}
            onClick={() => {
              clearTimeout(timer.current);
              setQuery("");
              if (!deferred) submitQuery("");
            }}
            className="text-muted hover:text-foreground hover:bg-subtle flex size-7 items-center justify-center rounded-full"
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </form>

      <fieldset className={section}>
        <legend className={cn(legend, "float-left w-full")}>{t("grade")}</legend>
        <div className="grid grid-cols-6 gap-1.5">
          <GradeButton
            label={t("allGrades")}
            pressed={!draft.grade}
            onClick={() => update({ grade: undefined })}
            className="col-span-6"
          />
          {GRADES.map((grade) => (
            <GradeButton
              key={grade}
              label={String(grade)}
              ariaLabel={ts("gradeLabel", { grade })}
              pressed={draft.grade === grade}
              onClick={() => update({ grade })}
            />
          ))}
        </div>
      </fieldset>

      <fieldset className={section}>
        <legend className={cn(legend, "float-left w-full")}>{t("group")}</legend>
        {SUBJECT_GROUPS.map((group) => (
          <label key={group} className={optionRow}>
            <input
              type="checkbox"
              checked={draft.groups.includes(group)}
              onChange={() => toggleGroup(group)}
              className={inputAccent}
            />
            {ts(`groupName.${group}`)}
          </label>
        ))}
      </fieldset>

      <fieldset className={section}>
        <legend className={cn(legend, "float-left w-full")}>{t("language")}</legend>
        <div className="flex flex-wrap gap-1.5">
          <LanguageOption
            name={languageName}
            label={t("allLanguages")}
            checked={!draft.language}
            onSelect={() => update({ language: undefined })}
          />
          {CATALOG_LANGUAGES.map((language) => (
            <LanguageOption
              key={language}
              name={languageName}
              label={ts(`language.${language}`)}
              checked={draft.language === language}
              onSelect={() => update({ language: language as CatalogLanguage })}
            />
          ))}
        </div>
      </fieldset>

      {deferred && (
        <button
          type="button"
          onClick={() => {
            clearTimeout(timer.current);
            const q = query.trim() || undefined;
            push({ ...draft, q, page: 1 });
          }}
          className="bg-brand hover:bg-brand-hover h-12 rounded-xl text-base font-bold text-white transition-colors"
        >
          {t("show")}
        </button>
      )}
    </div>
  );
}

function GradeButton({
  label,
  ariaLabel,
  pressed,
  onClick,
  className,
}: {
  label: string;
  ariaLabel?: string;
  pressed: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={ariaLabel}
      onClick={onClick}
      className={cn(
        "h-9 rounded-[0.625rem] border text-[0.9375rem] font-semibold transition-colors",
        pressed
          ? "border-brand bg-brand text-white shadow-sm"
          : "border-input-border bg-surface text-foreground hover:border-brand hover:bg-primary-soft",
        className,
      )}
    >
      {label}
    </button>
  );
}

function LanguageOption({
  name,
  label,
  checked,
  onSelect,
}: {
  name: string;
  label: string;
  checked: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={cn(
        "focus-within:outline-ring flex h-9 cursor-pointer items-center rounded-full border px-4 text-[0.9375rem] font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2",
        checked
          ? "border-brand bg-brand text-white shadow-sm"
          : "border-input-border bg-surface hover:border-brand hover:bg-primary-soft",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {label}
    </label>
  );
}

"use client";

import { RotateCcw, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Select, type SelectOption } from "@/components/ui/Select";
import { cn } from "@/lib/utils/cn";
import { GRADES } from "@/types/catalog";

const ALL = "all";
const labelClass = "text-muted text-xs font-semibold tracking-wide uppercase";

/**
 * Panel katalog sahifalari (o'yinlar, taqdimotlar) uchun filtr paneli — `CatalogFilterBar` bilan
 * bir xil ko'rinish: qidiruv + Fan / Sinf ro'yxatlari. Holat (URL) ota komponentda.
 */
export function PanelFilterBar({
  query,
  onQueryChange,
  searchLabel,
  searchPlaceholder,
  subject,
  grade,
  subjects,
  onSubjectChange,
  onGradeChange,
  activeCount,
  onReset,
  pending,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  searchLabel: string;
  searchPlaceholder: string;
  subject?: string;
  grade?: number;
  /** `{ value: fan slug'i, label: nomi }`. */
  subjects: SelectOption[];
  onSubjectChange: (subject: string | undefined) => void;
  /** Berilmasa Sinf ro'yxati ko'rsatilmaydi (o'quvchi paneli: sinf qat'iy). */
  onGradeChange?: (grade: number | undefined) => void;
  activeCount: number;
  onReset: () => void;
  pending?: boolean;
}) {
  const t = useTranslations("catalogPage");
  const ts = useTranslations("site");

  const subjectOptions: SelectOption[] = [{ value: ALL, label: t("allSubjects") }, ...subjects];
  const gradeOptions: SelectOption[] = [
    { value: ALL, label: t("allGrades") },
    ...GRADES.map((value) => ({ value: String(value), label: ts("gradeLabel", { grade: value }) })),
  ];

  return (
    <div
      role="search"
      aria-busy={pending || undefined}
      className={cn(
        "border-border bg-surface flex flex-col gap-4 rounded-2xl border p-4 shadow-sm transition-opacity sm:p-5",
        pending && "opacity-70",
      )}
    >
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:gap-4">
        <div className="flex flex-col gap-1.5 xl:w-72 xl:shrink-0">
          <label htmlFor="panel-catalog-q" className={labelClass}>
            {searchLabel}
          </label>
          <div className="border-input-border bg-surface focus-within:border-brand flex h-11 items-center gap-2 rounded-xl border-[1.5px] px-3">
            <Search className="text-muted size-4 shrink-0" aria-hidden />
            <input
              id="panel-catalog-q"
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={searchPlaceholder}
              className="text-foreground placeholder:text-placeholder min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label={t("clearSearch")}
                onClick={() => onQueryChange("")}
                className="text-muted hover:text-foreground hover:bg-subtle flex size-6 items-center justify-center rounded-full"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>
        </div>

        <div
          className={cn(
            "grid min-w-0 flex-1 items-end gap-x-3 gap-y-3",
            onGradeChange ? "grid-cols-2 md:max-w-lg" : "md:max-w-60",
          )}
        >
          <Select
            label={<span className={labelClass}>{t("subject")}</span>}
            value={subject ?? ALL}
            options={subjectOptions}
            onChange={(value) => onSubjectChange(value === ALL ? undefined : value)}
          />
          {onGradeChange && (
            <Select
              label={<span className={labelClass}>{t("grade")}</span>}
              value={grade ? String(grade) : ALL}
              options={gradeOptions}
              searchable={false}
              onChange={(value) => onGradeChange(value === ALL ? undefined : Number(value))}
            />
          )}
        </div>
      </div>

      {activeCount > 0 && (
        <div className="border-border flex items-center justify-between gap-3 border-t pt-3 text-sm">
          <span className="text-muted">{t("filtersWithCount", { count: activeCount })}</span>
          <button
            type="button"
            onClick={onReset}
            className="text-link hover:bg-subtle inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 font-semibold"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            {t("reset")}
          </button>
        </div>
      )}
    </div>
  );
}

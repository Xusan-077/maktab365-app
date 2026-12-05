"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Presentation, Search, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { GradeChips } from "@/components/admin/games/GradeChips";
import { Pagination } from "@/components/admin/Pagination";
import { QueryError } from "@/components/admin/QueryError";
import { useDebouncedSearch } from "@/components/admin/useDebouncedSearch";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminQueries } from "@/lib/admin/queries";
import { adminPresentationPath } from "@/lib/admin/routes";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import {
  PRESENTATIONS_PAGE_SIZE,
  adminPresentationQueries,
  type PresentationListParams,
} from "@/lib/presentations/admin-api";
import {
  parsePresentationListParams,
  serializePresentationListParams,
  withPresentationFilter,
} from "@/lib/presentations/admin-list-params";
import { DECK_THEMES } from "@/lib/presentations/themes";
import type { LocalizedText } from "@/types/i18n";
import { formatDate } from "@/lib/utils/format-date";
import { NewPresentationDialog } from "./NewPresentationDialog";

const ALL = "all";

/** `book.title` OpenAPI'da `unknown` (LocalizedText JSON). */
const bookTitle = (title: unknown, locale: Locale) =>
  title && typeof title === "object" && "uz" in title
    ? getLocalized(title as LocalizedText, locale)
    : "";

function Filters({
  params,
  update,
}: {
  params: PresentationListParams;
  update: (patch: Partial<PresentationListParams>) => void;
}) {
  const t = useTranslations("deckEditor");
  const locale = useLocale() as Locale;
  const subjects = useQuery(adminQueries.subjects());
  const [search, setSearch] = useDebouncedSearch(params.q, (value) => update({ q: value }));
  const subjectOptions = [
    { value: ALL, label: t("list.subjectAll") },
    ...(subjects.data ?? [])
      .filter(
        (subject) =>
          !params.grade ||
          subject.slug === params.book_subject ||
          (subject.grades ?? []).includes(params.grade),
      )
      .map((subject) => ({ value: subject.slug, label: getLocalized(subject.title, locale) })),
  ];

  return (
    <div role="search" className="flex flex-col gap-3">
      <GradeChips
        label={t("list.grades")}
        allLabel={t("list.allGrades")}
        value={params.grade ?? null}
        onChange={(grade) => update({ grade: grade ?? undefined })}
      />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_repeat(3,11rem)]">
        <div className="relative">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            aria-label={t("list.search")}
            placeholder={t("list.search")}
            type="search"
            value={search}
            className="pl-9"
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select
          aria-label={t("list.subject")}
          value={params.book_subject ?? ALL}
          options={subjectOptions}
          onChange={(value) => update({ book_subject: value === ALL ? undefined : value })}
        />
        <Select
          aria-label={t("list.theme")}
          value={params.subject ?? ALL}
          options={[
            { value: ALL, label: t("list.themeAll") },
            ...DECK_THEMES.map((value) => ({ value, label: t(`themes.${value}`) })),
          ]}
          onChange={(value) =>
            update({
              subject: value === ALL ? undefined : (value as PresentationListParams["subject"]),
            })
          }
        />
        <Select
          aria-label={t("list.status")}
          value={params.status ?? ALL}
          options={[
            { value: ALL, label: t("list.statusAll") },
            { value: "draft", label: t("status.draft") },
            { value: "published", label: t("status.published") },
          ]}
          onChange={(value) =>
            update({
              status: value === ALL ? undefined : (value as PresentationListParams["status"]),
            })
          }
        />
      </div>
    </div>
  );
}

/**
 * Admin: interaktiv prezentatsiyalar ro'yxati (`/admin/taqdimotlar`). Filtrlar URL'da
 * (`lib/presentations/admin-list-params.ts`); «Yangi taqdimot» — mavzuni tanlab yaratish,
 * muharrirdan «Orqaga» shu filtrlangan ro'yxatga qaytaradi.
 */
export function PresentationsView() {
  const t = useTranslations("deckEditor");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useMemo(() => parsePresentationListParams(searchParams), [searchParams]);
  const [creating, setCreating] = useState(false);
  const { data, error, isPending, refetch } = useQuery(adminPresentationQueries.list(params));
  const href = (next: PresentationListParams) => {
    const query = serializePresentationListParams(next);
    return query ? `${pathname}?${query}` : pathname;
  };
  const here = href(params);
  const navigate = (next: PresentationListParams) => router.replace(href(next));
  const update = (patch: Partial<PresentationListParams>) =>
    navigate(withPresentationFilter(params, patch));
  const filtered = Boolean(
    params.q || params.grade || params.book_subject || params.subject || params.status,
  );
  const addButton = (
    <Button onClick={() => setCreating(true)} data-testid="presentation-create">
      <Plus className="size-4" aria-hidden />
      {t("list.create")}
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("list.title")} description={t("list.description")} action={addButton} />
      <Filters params={params} update={update} />
      {filtered && (
        <div className="-mt-2">
          <Button variant="ghost" size="sm" onClick={() => navigate({})}>
            <X className="size-4" aria-hidden />
            {t("list.clear")}
          </Button>
        </div>
      )}

      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <Skeleton className="h-64" />
      ) : data.results.length === 0 ? (
        filtered ? (
          <EmptyState
            icon={Search}
            action={
              <Button variant="secondary" onClick={() => navigate({})}>
                {t("list.clear")}
              </Button>
            }
          >
            {t("list.emptyFiltered")}
          </EmptyState>
        ) : (
          <EmptyState icon={Presentation} action={addButton}>
            {t("list.empty")}
          </EmptyState>
        )
      ) : (
        <>
          <ul className="flex flex-col gap-2" data-testid="presentation-list">
            {data.results.map((item) => (
              <li key={item.id}>
                <Link
                  href={`${adminPresentationPath(item.id)}?qaytish=${encodeURIComponent(here)}`}
                  className="border-border bg-surface hover:bg-subtle flex flex-col gap-2 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{item.title}</span>
                    <span className="text-muted block truncate text-sm">
                      {[
                        t("list.grade", { grade: item.grade }),
                        bookTitle(item.book.title, locale),
                        item.chapter_title,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="text-muted flex shrink-0 flex-wrap items-center gap-2 text-sm">
                    <Badge variant={item.status === "published" ? "success" : "neutral"}>
                      {t(`status.${item.status}`)}
                    </Badge>
                    <Badge>{t(`themes.${item.subject}`)}</Badge>
                    <span className="tabular-nums">
                      {t("list.slides", { count: item.slide_count })}
                    </span>
                    <span>
                      {t("list.updated", { date: formatDate(item.updated_at, locale, "dayMonth") })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination
            page={params.page ?? 1}
            pageSize={PRESENTATIONS_PAGE_SIZE}
            total={data.count}
            onPageChange={(page) => navigate({ ...params, page })}
          />
        </>
      )}

      {creating && (
        <NewPresentationDialog
          open
          onOpenChange={(open) => !open && setCreating(false)}
          returnTo={here}
        />
      )}
    </div>
  );
}

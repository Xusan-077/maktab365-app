"use client";

import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookMarked, Pencil, Plus, Search, Settings2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Pagination } from "@/components/admin/Pagination";
import { QueryError } from "@/components/admin/QueryError";
import { BookStatusBadge } from "@/components/admin/StatusBadge";
import { useDebouncedSearch } from "@/components/admin/useDebouncedSearch";
import { BookCover } from "@/components/books/BookCover";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonVariants } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Select, type SelectOption } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { withBooksSection } from "@/lib/admin/books-section";
import { adminLibraryBookPath, ADMIN_ROUTES } from "@/lib/admin/routes";
import { bookGroup } from "@/lib/books/filters";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { LIBRARY_PAGE_SIZE, type AdminBook, type LibraryListParams } from "@/lib/library/admin-api";
import { libraryQueries } from "@/lib/library/admin-queries";
import {
  parseLibraryParams,
  serializeLibraryParams,
  withLibraryFilter,
} from "@/lib/library/list-params";
import { cn } from "@/lib/utils/cn";
import { formatDate } from "@/lib/utils/format-date";
import { GRADES } from "@/types/catalog";

/** Tizim turi: maktab darsliklari o'z bo'limida (`/admin/kitoblar`), bu yerda ko'rsatilmaydi. */
const TEXTBOOK_TYPE = "maktab-darsliklari";
const ALL = "all";
const LANGUAGES = ["uz", "ru", "en"] as const;

const TAB = "min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors";
const TAB_ON = "border-primary-600 bg-primary-600 text-white";
const TAB_OFF = "border-border bg-surface hover:bg-subtle";

function Row({ book }: { book: AdminBook }) {
  const t = useTranslations("admin.library");
  const tb = useTranslations("books");
  const locale = useLocale() as Locale;
  const typeName = getLocalized(book.book_type_info.name, locale);
  const href = adminLibraryBookPath(book.id);
  const meta = [
    typeName,
    book.grade_level ? tb("gradeLabel", { grade: book.grade_level }) : null,
    book.page_count > 0 ? tb("pages", { count: book.page_count }) : null,
    formatDate(book.created_at, locale, "dayMonth"),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="border-border bg-surface flex items-start gap-3 rounded-xl border p-3 sm:items-center sm:gap-4 sm:p-4">
      <div className="w-12 shrink-0 sm:w-14">
        <BookCover
          title={book.title}
          typeLabel={typeName}
          group={bookGroup(book.book_type_info.slug, book.reading_mode ?? "standard")}
          src={book.cover_url}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Link href={href} className="hover:text-link line-clamp-2 font-semibold">
          {book.title || t("untitled")}
        </Link>
        {book.author && <p className="text-muted line-clamp-1 text-sm">{book.author}</p>}
        <p className="text-faint text-sm tabular-nums">{meta}</p>
        <div className="flex flex-wrap items-center gap-2">
          {!book.has_file && (
            <span className="text-muted text-sm font-medium">{t("status.noFile")}</span>
          )}
          <BookStatusBadge published={book.is_published} />
        </div>
      </div>
      <Link
        href={href}
        className={buttonVariants({ variant: "secondary", size: "sm" })}
        aria-label={`${t("edit")}: ${book.title}`}
      >
        <Pencil className="size-4" aria-hidden />
        <span className="hidden sm:inline">{t("edit")}</span>
      </Link>
    </li>
  );
}

function Filters({
  params,
  update,
}: {
  params: LibraryListParams;
  update: (patch: Partial<LibraryListParams>) => void;
}) {
  const t = useTranslations("admin.library");
  const tg = useTranslations("admin.books");
  const tb = useTranslations("admin.bookStatus");
  const tl = useTranslations("pdfBooks.page.passport.languages");
  const [search, setSearch] = useDebouncedSearch(params.search, (value) =>
    update({ search: value || undefined }),
  );
  const gradeOptions: SelectOption[] = [
    { value: ALL, label: tg("filters.allGrades") },
    ...GRADES.map((grade) => ({ value: String(grade), label: tg("gradeLabel", { grade }) })),
  ];
  const languageOptions: SelectOption[] = [
    { value: ALL, label: tg("filters.allLanguages") },
    ...LANGUAGES.map((code) => ({ value: code, label: tl(code) })),
  ];
  const statusOptions: SelectOption[] = [
    { value: ALL, label: tg("filters.allStatuses") },
    { value: "published", label: tb("published") },
    { value: "draft", label: tb("draft") },
  ];

  return (
    <div role="search" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div className="relative">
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
      <Select
        aria-label={tg("filters.grade")}
        value={params.grade ? String(params.grade) : ALL}
        options={gradeOptions}
        searchable={false}
        onChange={(value) => update({ grade: value === ALL ? undefined : Number(value) })}
      />
      <Select
        aria-label={tg("filters.language")}
        value={params.language ?? ALL}
        options={languageOptions}
        searchable={false}
        onChange={(value) => update({ language: LANGUAGES.find((code) => code === value) })}
      />
      <Select
        aria-label={tg("filters.status")}
        value={params.status ?? ALL}
        options={statusOptions}
        searchable={false}
        onChange={(value) =>
          update({ status: value === "published" || value === "draft" ? value : undefined })
        }
      />
    </div>
  );
}

/**
 * Admin "Kutubxona": faqat kutubxona kitoblari (darsliklar — `/admin/kitoblar`). Filtrlar URL'da.
 * Turlarni admin boshqaradi (`/admin/kutubxona/turlar`).
 */
export function LibraryView({ nav }: { nav?: ReactNode } = {}) {
  const t = useTranslations("admin.library");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = useMemo(() => parseLibraryParams(searchParams), [searchParams]);
  const navigate = (next: LibraryListParams) => {
    const query = withBooksSection(searchParams, serializeLibraryParams(next));
    router.replace(query ? `${pathname}?${query}` : pathname);
  };
  const update = (patch: Partial<LibraryListParams>) => navigate(withLibraryFilter(params, patch));
  const query = useQuery(libraryQueries.list(params));
  const types = useQuery(libraryQueries.types());
  const filtered = Boolean(
    params.search || params.type || params.grade || params.language || params.status,
  );
  const typeTabs = (types.data ?? []).filter((type) => type.slug !== TEXTBOOK_TYPE);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        action={
          <div className="flex flex-wrap gap-2">
            <Link href={ADMIN_ROUTES.libraryTypes} className={buttonVariants({ variant: "ghost" })}>
              <Settings2 className="size-4" aria-hidden />
              {t("manageTypes")}
            </Link>
            <Link href={ADMIN_ROUTES.newLibraryBook} className={buttonVariants()}>
              <Plus className="size-4" aria-hidden />
              {t("add")}
            </Link>
          </div>
        }
      />
      {nav}

      <nav aria-label={t("filters.typesLabel")} className="-mx-4 sm:mx-0">
        <ul className="flex gap-2 overflow-x-auto px-4 pb-1 sm:flex-wrap sm:overflow-visible sm:px-0">
          <li className="shrink-0">
            <button
              type="button"
              aria-pressed={!params.type}
              onClick={() => update({ type: undefined })}
              className={cn(TAB, params.type ? TAB_OFF : TAB_ON)}
            >
              {t("filters.allTypes")}
            </button>
          </li>
          {typeTabs.map((type) => (
            <li key={type.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={params.type === type.slug}
                onClick={() => update({ type: type.slug })}
                className={cn(
                  TAB,
                  params.type === type.slug ? TAB_ON : TAB_OFF,
                  !type.is_active && "opacity-60",
                )}
              >
                {getLocalized(type.name, locale)}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <Filters params={params} update={update} />
      {filtered && (
        <div>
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
              <Skeleton className="h-28 w-full rounded-xl" />
            </li>
          ))}
        </ul>
      ) : query.data.results.length === 0 ? (
        <EmptyState icon={BookMarked}>{filtered ? t("emptyFiltered") : t("empty")}</EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-3">
            {query.data.results.map((book) => (
              <Row key={book.id} book={book} />
            ))}
          </ul>
          <Pagination
            page={params.page ?? 1}
            pageSize={LIBRARY_PAGE_SIZE}
            total={query.data.count}
            onPageChange={(page) => navigate({ ...params, page })}
          />
        </>
      )}
    </div>
  );
}

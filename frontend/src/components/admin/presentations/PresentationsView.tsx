"use client";

import { useDeferredValue, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Presentation, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Pagination } from "@/components/admin/Pagination";
import { QueryError } from "@/components/admin/QueryError";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { adminPresentationPath } from "@/lib/admin/routes";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import {
  PRESENTATIONS_PAGE_SIZE,
  adminPresentationQueries,
  type PresentationListParams,
} from "@/lib/presentations/admin-api";
import { DECK_THEMES } from "@/lib/presentations/themes";
import type { LocalizedText } from "@/types/i18n";
import { formatDate } from "@/lib/utils/format-date";

/** `book.title` OpenAPI'da `unknown` (LocalizedText JSON). */
const bookTitle = (title: unknown, locale: Locale) =>
  title && typeof title === "object" && "uz" in title
    ? getLocalized(title as LocalizedText, locale)
    : "";

/** Admin: interaktiv prezentatsiyalar ro'yxati (`/admin/taqdimotlar`). */
export function PresentationsView() {
  const t = useTranslations("deckEditor");
  const locale = useLocale() as Locale;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<PresentationListParams["status"] | "">("");
  const [subject, setSubject] = useState<PresentationListParams["subject"] | "">("");
  const [page, setPage] = useState(1);
  const query = useDeferredValue(q.trim());
  const params: PresentationListParams = {
    ...(query && { q: query }),
    ...(status && { status }),
    ...(subject && { subject }),
    ...(page > 1 && { page }),
  };
  const { data, error, isPending, refetch } = useQuery(adminPresentationQueries.list(params));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("list.title")} description={t("list.description")} />
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_12rem_12rem]">
        <div className="relative">
          <Search
            className="text-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            aria-label={t("list.search")}
            placeholder={t("list.search")}
            type="search"
            value={q}
            className="pl-9"
            onChange={(event) => {
              setQ(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <Select
          aria-label={t("list.status")}
          value={status ?? ""}
          options={[
            { value: "", label: t("list.statusAll") },
            { value: "draft", label: t("status.draft") },
            { value: "published", label: t("status.published") },
          ]}
          onChange={(value) => {
            setStatus(value as typeof status);
            setPage(1);
          }}
        />
        <Select
          aria-label={t("list.subject")}
          value={subject ?? ""}
          options={[
            { value: "", label: t("list.subjectAll") },
            ...DECK_THEMES.map((value) => ({ value, label: t(`themes.${value}`) })),
          ]}
          onChange={(value) => {
            setSubject(value as typeof subject);
            setPage(1);
          }}
        />
      </div>

      {error ? (
        <QueryError error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <Skeleton className="h-64" />
      ) : data.results.length === 0 ? (
        <EmptyState icon={Presentation}>{t("list.empty")}</EmptyState>
      ) : (
        <>
          <ul className="flex flex-col gap-2" data-testid="presentation-list">
            {data.results.map((item) => (
              <li key={item.id}>
                <Link
                  href={adminPresentationPath(item.id)}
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
            page={page}
            pageSize={PRESENTATIONS_PAGE_SIZE}
            total={data.count}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}

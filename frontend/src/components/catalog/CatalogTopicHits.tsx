"use client";

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/Skeleton";
import type { Locale } from "@/lib/i18n/config";
import { getLocalized } from "@/lib/i18n/localized";
import { Link } from "@/lib/i18n/navigation";
import { pdfQueries, SEARCH_MIN_LENGTH } from "@/lib/pdf-books/queries";
import { readerPath } from "@/lib/utils/routes";

const MAX_HITS = 6;

/**
 * Katalog qidiruvida mavzular (mundarija bo'limlari): «kvadrat tenglama» kabi so'rov kitob nomida
 * bo'lmasa ham mavzuga olib boradi. Kitob topilmagan bo'lsa va mavzu ham bo'lmasa — `fallback`.
 */
export function CatalogTopicHits({ q, fallback }: { q: string; fallback?: ReactNode }) {
  const t = useTranslations("catalogPage.topics");
  const locale = useLocale() as Locale;
  const enabled = q.trim().length >= SEARCH_MIN_LENGTH;
  const hits = useQuery({ ...pdfQueries.chapterSearch(q.trim()), enabled });

  if (!enabled) return fallback ?? null;
  if (hits.isPending) {
    return fallback ? <Skeleton className="h-40 rounded-2xl" /> : null;
  }
  const items = (hits.data ?? []).slice(0, MAX_HITS);
  if (items.length === 0) return fallback ?? null;

  return (
    <section
      aria-labelledby="catalog-topics"
      className="flex flex-col gap-3"
      data-testid="catalog-topics"
    >
      <h2 id="catalog-topics" className="text-xl font-medium tracking-tight">
        {t("title")}
      </h2>
      <ul className="grid gap-2 sm:grid-cols-2">
        {items.map((hit) => (
          <li key={hit.id}>
            <Link
              href={readerPath(hit.book, hit.page)}
              className="border-border bg-surface hover:bg-subtle flex min-h-14 items-start gap-3 rounded-2xl border px-4 py-3 transition-colors"
            >
              <BookOpen className="text-link mt-0.5 size-5 shrink-0" aria-hidden />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium text-pretty">{hit.title}</span>
                <span className="text-muted text-sm">
                  {t("meta", { book: getLocalized(hit.book.title, locale), page: hit.page })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

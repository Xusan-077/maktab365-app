"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { MAIN_CONTENT_ID } from "@/components/layout/SkipLink";

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

/** Sahifalash: oldingi/keyingi va "N / M" (ro'yxat URL'dagi `page` bilan boshqariladi). */
export function Pagination({ page, pageSize, total, onPageChange }: PaginationProps) {
  const t = useTranslations("admin.common");
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;

  // Yangi sahifa ro'yxat boshidan ko'rinsin (uzun ro'yxat pastida bosilgan bo'lsa).
  const go = (next: number) => {
    onPageChange(next);
    document.getElementById(MAIN_CONTENT_ID)?.scrollIntoView?.({ block: "start" });
  };

  return (
    <nav aria-label={t("pagination")} className="flex items-center justify-between gap-3">
      <p className="text-muted text-sm" aria-live="polite">
        {t("pageOf", { page, pages })}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => go(page - 1)}>
          <ChevronLeft className="size-4" aria-hidden />
          {t("prev")}
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => go(page + 1)}>
          {t("next")}
          <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
    </nav>
  );
}

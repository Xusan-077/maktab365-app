"use client";

import { useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { PdfPageCanvas } from "@/components/pdf/PdfPageCanvas";
import { usePdfDocument } from "@/components/pdf/usePdfDocument";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { topicPageRange } from "@/lib/admin/game-dashboard";

export interface TopicPagesTarget {
  bookId: string;
  title: string;
  page: number;
  endPage: number;
}

const control =
  "inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface transition-colors hover:bg-subtle disabled:pointer-events-none disabled:opacity-40";

/** Mavzu betlari (pdf.js): faqat `page`–`endPage` oralig'i, bittadan, ←/→ bilan. */
function TopicPages({ target }: { target: TopicPagesTarget }) {
  const t = useTranslations("admin.games.dashboard.coverage.pages");
  const document = usePdfDocument(target.bookId);
  const range = topicPageRange(target.page, target.endPage, document.doc?.numPages);
  const [page, setPage] = useState(range.first);
  const current = Math.min(Math.max(page, range.first), range.last);
  const [rendered, setRendered] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const go = (next: number) => setPage(Math.min(Math.max(next, range.first), range.last));
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") go(current - 1);
    else if (event.key === "ArrowRight") go(current + 1);
    else return;
    event.preventDefault();
  };

  if (document.error || failed) {
    return (
      <div role="alert" className="flex flex-col items-start gap-2 py-6">
        <p className="text-danger text-sm">{t("error")}</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setFailed(false);
            document.reload();
          }}
        >
          {t("retry")}
        </Button>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col gap-3 outline-none"
      tabIndex={0}
      onKeyDown={onKeyDown}
      data-testid="topic-pages"
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className={control}
          onClick={() => go(current - 1)}
          disabled={current <= range.first}
          aria-label={t("prev")}
        >
          <ChevronLeft aria-hidden className="size-5" />
        </button>
        <p className="text-sm tabular-nums" aria-live="polite" data-testid="topic-pages-position">
          {t("position", {
            page: current,
            index: current - range.first + 1,
            total: range.last - range.first + 1,
          })}
        </p>
        <button
          type="button"
          className={control}
          onClick={() => go(current + 1)}
          disabled={current >= range.last}
          aria-label={t("next")}
        >
          <ChevronRight aria-hidden className="size-5" />
        </button>
      </div>
      <div className="border-border bg-subtle relative min-h-[50dvh] overflow-hidden rounded-lg border">
        {(!document.doc || rendered !== current) && (
          <Skeleton className="absolute inset-0 rounded-none" />
        )}
        {document.doc && (
          <PdfPageCanvas
            key={current}
            doc={document.doc}
            pageNumber={current}
            label={t("pageLabel", { page: current })}
            onRendered={() => setRendered(current)}
            onError={() => setFailed(true)}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Admin qamrovi: mavzuni darslikda ochish — modalda faqat shu mavzuning betlari (pdf.js).
 * PDF faqat modal ochilganda yuklanadi.
 */
export function TopicPagesDialog({
  target,
  onClose,
}: {
  target: TopicPagesTarget | null;
  onClose: () => void;
}) {
  const t = useTranslations("admin.games.dashboard.coverage.pages");
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={target?.title ?? ""}
      description={
        target
          ? target.page === target.endPage
            ? t("single", { page: target.page })
            : t("range", { from: target.page, to: target.endPage })
          : undefined
      }
      className="max-w-3xl"
    >
      {target && (
        <TopicPages key={`${target.bookId}:${target.page}:${target.endPage}`} target={target} />
      )}
    </Dialog>
  );
}

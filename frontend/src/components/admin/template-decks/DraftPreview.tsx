"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { deckQueries } from "@/lib/template-decks/queries";
import type { DeckPreview } from "@/lib/template-decks/types";
import { DeckSlidesViewer } from "./DeckSlidesViewer";
import { DeckThumbGrid } from "./DeckThumbGrid";

const LINK =
  "border-border hover:bg-subtle inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-semibold";

/**
 * Saqlamasdan ko'rish natijasi: tayyorlanish holati, sig'magan matnlar (slayd bo'yicha),
 * sahifa eskizlari (to'liq ekranda ochiladi), PDF va PPTX yuklab olish.
 */
export function DraftPreview({ initial, title }: { initial: DeckPreview; title: string }) {
  const t = useTranslations("templateDecks.admin.draftPreview");
  const query = useQuery({ ...deckQueries.preview(initial.id), initialData: initial });
  const preview = query.data;
  const [viewerPage, setViewerPage] = useState<number | null>(null);

  if (preview.render_status === "failed") {
    return (
      <p role="alert" className="text-danger text-sm" data-testid="draft-preview-failed">
        {t("failed", { code: preview.render_error || "render_failed" })}
      </p>
    );
  }
  if (preview.render_status !== "ready" || !preview.pdf_url) {
    return (
      <p
        role="status"
        className="bg-subtle text-muted flex items-center gap-2 rounded-lg p-3 text-sm"
        data-testid="draft-preview-pending"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        {t("pending")}
      </p>
    );
  }

  return (
    <section className="flex flex-col gap-3" aria-label={t("title")} data-testid="draft-preview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{t("ready", { count: preview.page_count })}</h3>
        <div className="flex flex-wrap gap-2">
          <a href={preview.pdf_url} download className={LINK}>
            <Download className="size-4" aria-hidden="true" />
            {t("pdf")}
          </a>
          {preview.pptx_url && (
            <a href={preview.pptx_url} download className={LINK}>
              <Download className="size-4" aria-hidden="true" />
              {t("pptx")}
            </a>
          )}
        </div>
      </div>
      {preview.warnings.length > 0 && (
        <div
          role="alert"
          className="bg-accent-soft text-accent-soft-foreground rounded-lg p-3 text-sm"
          data-testid="draft-preview-warnings"
        >
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
            {t("warnings", { count: preview.warnings.length })}
          </p>
          <ul className="mt-1 list-disc pl-6">
            {preview.warnings.map((warning, index) => (
              <li key={index}>{t("warning", { slide: warning.slide + 1, text: warning.text })}</li>
            ))}
          </ul>
        </div>
      )}
      <DeckThumbGrid
        key={preview.pdf_url}
        src={preview.pdf_url}
        pageCount={preview.page_count}
        onOpen={setViewerPage}
      />
      <DeckSlidesViewer
        open={viewerPage !== null}
        onClose={() => setViewerPage(null)}
        title={title}
        src={preview.pdf_url}
        pageCount={preview.page_count}
        initialPage={viewerPage ?? 1}
      />
    </section>
  );
}

"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Maximize2, Presentation } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { deckQueries } from "@/lib/template-decks/queries";
import type { DeckAdmin } from "@/lib/template-decks/types";
import { DeckDownloadButtons } from "./DeckDownloadButtons";
import { DeckSlidesViewer } from "./DeckSlidesViewer";
import { isRendering } from "./deck-meta";

/**
 * Tahrirlash formasidagi «Joriy taqdimot» kartasi — PPTX shablonli va PDF uchun bir xil: muqova,
 * sahifalar soni, shablon nomi, to'liq ekranda ko'rish va yuklab olish. Almashtirish (yangi PDF
 * yoki yangi slaydlar) shu karta ostida.
 */
export function CurrentDeckCard({ deck }: { deck: DeckAdmin }) {
  const t = useTranslations("templateDecks.admin.current");
  const tp = useTranslations("templateDecks.admin.preview");
  const templates = useQuery({
    ...deckQueries.pptxTemplates(),
    enabled: Boolean(deck.pptx_template),
  });
  const template = templates.data?.find((item) => item.id === deck.pptx_template);
  const [page, setPage] = useState<number | null>(null);
  const title = deck.topic || deck.title;

  return (
    <section className="flex flex-col gap-3" data-testid="deck-current">
      <h3 className="text-sm font-semibold">{t("title")}</h3>
      <div className="border-border bg-subtle/50 flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center">
        <button
          type="button"
          onClick={() => setPage(1)}
          disabled={!deck.pdf_url}
          aria-label={tp("openViewer")}
          className="border-border bg-surface text-muted focus-visible:ring-ring relative flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-lg border focus-visible:ring-4 focus-visible:outline-none sm:w-40"
        >
          {deck.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- R2/S3 ommaviy URL
            <img src={deck.cover_url} alt="" className="size-full object-cover" />
          ) : (
            <Presentation className="size-7" aria-hidden />
          )}
        </button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="font-semibold">
            {deck.pdf_url
              ? t(deck.source === "pdf" ? "pdf" : "pptx", { count: deck.slide_count })
              : isRendering(deck)
                ? t("rendering")
                : t("none")}
          </p>
          {template && (
            <p className="text-muted text-sm">{tp("template", { name: template.name })}</p>
          )}
          {isRendering(deck) && (
            <p className="text-muted flex items-center gap-1.5 text-sm" role="status">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {tp("rendering")}
            </p>
          )}
          <div className="-ml-2 flex flex-wrap items-center gap-1">
            {deck.pdf_url && (
              <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setPage(1)}>
                <Maximize2 className="size-4" aria-hidden="true" />
                {tp("openViewer")}
              </Button>
            )}
            <DeckDownloadButtons deck={deck} />
          </div>
        </div>
      </div>
      {deck.pdf_url && (
        <DeckSlidesViewer
          open={page !== null}
          onClose={() => setPage(null)}
          title={title}
          src={deck.pdf_url}
          pageCount={deck.slide_count}
          initialPage={page ?? 1}
          actions={<DeckDownloadButtons deck={deck} tone="dark" />}
        />
      )}
    </section>
  );
}

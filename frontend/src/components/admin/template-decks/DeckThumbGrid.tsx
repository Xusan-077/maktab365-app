"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PdfPageCanvas } from "@/components/pdf/PdfPageCanvas";
import { usePresentationPdf } from "@/components/pdf/usePdfDocument";
import type { PDFDocumentProxy } from "@/lib/pdf/pdfjs";
import { cn } from "@/lib/utils/cn";

/** Ko'rish oynasidagi eskizlar soni (qolgani «Yana N ta» — to'liq ko'rgichda). */
export const MAX_THUMBS = 24;

const TILE =
  "border-border bg-subtle focus-visible:ring-ring relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-lg border focus-visible:ring-4 focus-visible:outline-none";

/** Eskiz: ko'rinishga kelgach chiziladi (pdf.js, kichik canvas). */
function Thumb({
  doc,
  page,
  total,
  onOpen,
}: {
  doc: PDFDocumentProxy;
  page: number;
  total: number;
  onOpen: (page: number) => void;
}) {
  const t = useTranslations("templateDecks.admin.preview");
  const tDeck = useTranslations("deck");
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: "200px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onOpen(page)}
      aria-label={t("openAt", { n: page })}
      className={cn(TILE, "hover:border-primary-600 transition-colors")}
      data-testid="deck-thumb"
    >
      {visible && (
        <PdfPageCanvas
          doc={doc}
          pageNumber={page}
          fit="contain"
          priority={page}
          label={tDeck("pageLabel", { n: page, total })}
          onError={() => undefined}
        />
      )}
      <span className="absolute bottom-1 left-1 rounded bg-black/65 px-1.5 text-xs font-semibold text-white tabular-nums">
        {page}
      </span>
    </button>
  );
}

/**
 * Taqdimot sahifalari eskizlari (PDF manba ham, PPTX'dan tayyorlangan PDF ham) — brauzerda
 * pdf.js bilan, server rasm chizmaydi. Eskiz bosilsa shu sahifadan to'liq ko'rgich ochiladi.
 */
export function DeckThumbGrid({
  src,
  pageCount,
  onOpen,
  max = MAX_THUMBS,
}: {
  /** Admin javobidagi `pdf_url`. */
  src: string;
  /** Serverdagi sahifalar soni (hujjat ochilguncha). */
  pageCount: number;
  onOpen: (page: number) => void;
  max?: number;
}) {
  const t = useTranslations("templateDecks.admin.preview");
  const { doc, error, reload } = usePresentationPdf(src);
  const total = doc?.numPages ?? pageCount;
  const shown = Math.min(total, max);
  const hidden = total - shown;

  if (error && !doc) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
        <p className="text-danger">{t("loadError")}</p>
        <button type="button" onClick={reload} className="text-link font-semibold">
          {t("retry")}
        </button>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4" data-testid="deck-thumbs">
      {Array.from({ length: shown }, (_, index) => (
        <li key={index}>
          {doc ? (
            <Thumb doc={doc} page={index + 1} total={total} onOpen={onOpen} />
          ) : (
            <div className={cn(TILE, "animate-pulse")} aria-hidden />
          )}
        </li>
      ))}
      {hidden > 0 && (
        <li>
          <button
            type="button"
            onClick={() => onOpen(max + 1)}
            className="border-border bg-subtle text-muted hover:text-foreground flex aspect-video w-full items-center justify-center rounded-lg border text-sm font-semibold"
          >
            {t("more", { count: hidden })}
          </button>
        </li>
      )}
    </ul>
  );
}

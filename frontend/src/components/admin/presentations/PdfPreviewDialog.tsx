"use client";

import { useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import type { PdfDeckSource } from "@/components/presentations/PdfDeckViewer";

/** Ko'rgich (pdf.js ham) faqat brauzerda va faqat oyna ochilganda yuklanadi. */
const PdfDeckViewer = dynamic(
  () => import("@/components/presentations/PdfDeckViewer").then((mod) => mod.PdfDeckViewer),
  { ssr: false },
);

export interface PdfPreviewDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Slaydlar tayyor bo'lsa — o'quvchi ko'radigan rasmlar, aks holda asl PDF (pdf.js). */
  source: PdfDeckSource;
  /** Asl PDF (admin javobidagi `pdf_url`) — «Yuklab olish». */
  downloadUrl: string | null;
  initialPage?: number;
}

/**
 * Admin: taqdimotni to'liq ekranli oynada slaydma-slayd ko'rish va PDF'ni yuklab olish.
 * Native `<dialog>` (`showModal`): fokus ichida qoladi, Esc yopadi.
 */
export function PdfPreviewDialog({
  open,
  onClose,
  title,
  source,
  downloadUrl,
  initialPage,
}: PdfPreviewDialogProps) {
  const t = useTranslations("deckEditor.pdf");
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-neutral-950 p-0"
      data-testid="pdf-preview-dialog"
    >
      {open && (
        <PdfDeckViewer
          source={source}
          title={title}
          onBack={onClose}
          initialPage={initialPage}
          actions={
            downloadUrl && (
              <a
                href={downloadUrl}
                download
                target="_blank"
                rel="noopener"
                className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-white/10 px-4 text-sm font-medium text-white hover:bg-white/20 focus-visible:outline-white"
                data-testid="pdf-preview-download"
              >
                <Download className="size-4" aria-hidden />
                <span className="hidden sm:inline">{t("download")}</span>
              </a>
            )
          }
        />
      )}
    </dialog>
  );
}

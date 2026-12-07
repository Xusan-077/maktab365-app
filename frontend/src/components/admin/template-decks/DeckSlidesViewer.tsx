"use client";

import { useEffect, useRef, type ReactNode } from "react";
import dynamic from "next/dynamic";

/** Ko'rgich (pdf.js ham) faqat brauzerda va faqat oyna ochilganda yuklanadi. */
const PdfDeckViewer = dynamic(
  () => import("@/components/presentations/PdfDeckViewer").then((mod) => mod.PdfDeckViewer),
  { ssr: false },
);

/**
 * Admin: taqdimotni to'liq ekranli oynada slaydma-slayd ko'rish (o'quvchi ko'radigani bilan bir
 * xil ko'rgich). Native `<dialog>` (`showModal`): fokus ichida, Esc yopadi; ochiq modal ustida
 * ham ochiladi (top layer).
 */
export function DeckSlidesViewer({
  open,
  onClose,
  title,
  src,
  pageCount,
  initialPage,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  src: string;
  pageCount: number;
  initialPage?: number;
  /** Sarlavha o'ng tomonida (yuklab olish tugmalari). */
  actions?: ReactNode;
}) {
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
      data-testid="deck-slides-viewer"
    >
      {open && (
        <PdfDeckViewer
          src={src}
          pageCount={pageCount}
          title={title}
          onBack={onClose}
          initialPage={initialPage}
          actions={actions}
        />
      )}
    </dialog>
  );
}

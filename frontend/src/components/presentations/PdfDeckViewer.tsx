"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { PdfPageCanvas } from "@/components/pdf/PdfPageCanvas";
import { usePresentationPdf } from "@/components/pdf/usePdfDocument";
import { useFullscreen } from "@/hooks/useFullscreen";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { clampPage } from "@/lib/pdf/page-nav";
import { swipeDirection } from "@/lib/pdf/swipe";

export interface PdfDeckViewerProps {
  /** Ommaviy PDF URL (`presentation.pdf_url`). */
  src: string;
  title: string;
  /** Serverdagi sahifalar soni (hujjat ochilguncha ko'rsatiladi). */
  pageCount: number;
  backHref: string;
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const control =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-35 motion-safe:active:scale-95";

/**
 * PDF taqdimot: har sahifa — bitta slayd, ekranga sig'ib (`contain`) canvas'ga chiziladi. Faqat joriy
 * sahifa chiziladi; pdf.js Range so'rovlari bilan kerakli bo'laklarni yuklaydi. ←/→ (PageUp/PageDown,
 * Space), Home/End, F — to'liq ekran, Esc — orqaga; telefonda swipe.
 */
export function PdfDeckViewer({ src, title, pageCount, backHref }: PdfDeckViewerProps) {
  const t = useTranslations("deck");
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const document_ = usePresentationPdf(src);
  const { doc } = document_;
  const total = doc?.numPages ?? Math.max(pageCount, 1);
  const [page, setPage] = useState(1);
  const current = clampPage(page, total);
  const [renderFailed, setRenderFailed] = useState(false);

  const go = useCallback((next: number) => setPage(clampPage(next, total)), [total]);

  const toggleFullscreen = fullscreen.toggle;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      const key = event.key;
      if (key === "ArrowRight" || key === "PageDown" || key === " ") go(current + 1);
      else if (key === "ArrowLeft" || key === "PageUp") go(current - 1);
      else if (key === "Home") go(1);
      else if (key === "End") go(total);
      else if (key.toLowerCase() === "f" && fullscreen.supported) toggleFullscreen();
      else if (key === "Escape" && !fullscreen.active) router.push(backHref);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    go,
    current,
    total,
    fullscreen.supported,
    fullscreen.active,
    toggleFullscreen,
    router,
    backHref,
  ]);

  const touch = useRef<{ x: number; y: number; at: number } | null>(null);
  const onPointerDown = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    touch.current = { x: event.clientX, y: event.clientY, at: event.timeStamp };
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const direction = swipeDirection(
      event.clientX - start.x,
      event.clientY - start.y,
      event.timeStamp - start.at,
    );
    if (direction === "next") go(current + 1);
    if (direction === "prev") go(current - 1);
  };

  const retry = () => {
    setRenderFailed(false);
    document_.reload();
  };
  const failed = (document_.error && !doc) || renderFailed;

  return (
    <div
      ref={rootRef}
      className="flex h-dvh flex-col overflow-hidden bg-neutral-950 text-white"
      data-testid="pdf-deck-viewer"
    >
      <header className="flex items-center gap-2 px-3 py-2 sm:px-4">
        <Link
          href={backHref}
          className={control}
          aria-label={t("back")}
          title={t("back")}
          data-testid="pdf-deck-back"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-center text-sm font-medium">{title}</h1>
        {fullscreen.supported ? (
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={t(fullscreen.active ? "exitFullscreen" : "fullscreen")}
            title={t(fullscreen.active ? "exitFullscreen" : "fullscreen")}
            aria-pressed={fullscreen.active}
            data-testid="pdf-deck-fullscreen"
            className={control}
          >
            {fullscreen.active ? (
              <Minimize2 className="size-5" aria-hidden />
            ) : (
              <Maximize2 className="size-5" aria-hidden />
            )}
          </button>
        ) : (
          <span className="size-11 shrink-0" aria-hidden />
        )}
      </header>

      <div
        className="min-h-0 flex-1 touch-pan-y px-2 select-none sm:px-6"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (touch.current = null)}
      >
        {failed ? (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-3">
            <p className="text-center text-sm text-red-300">{t("loadError")}</p>
            <button
              type="button"
              onClick={retry}
              className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 text-sm font-medium hover:bg-white/20 focus-visible:outline-white"
            >
              {t("retry")}
            </button>
          </div>
        ) : doc ? (
          <PdfPageCanvas
            doc={doc}
            fit="contain"
            pageNumber={current}
            label={t("pageLabel", { n: current, total })}
            onError={() => setRenderFailed(true)}
          />
        ) : (
          <div
            role="status"
            aria-label={t("loading")}
            className="flex h-full items-center justify-center"
          >
            <div className="aspect-video w-full max-w-3xl animate-pulse rounded-md bg-white/10" />
          </div>
        )}
      </div>

      <nav
        aria-label={t("navigation")}
        className="flex items-center justify-center gap-4 px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:py-4"
      >
        <button
          type="button"
          className={control}
          aria-label={t("prev")}
          data-testid="pdf-deck-prev"
          disabled={current <= 1}
          onClick={() => go(current - 1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <p
          className="min-w-24 text-center text-sm tabular-nums"
          data-testid="pdf-deck-position"
          aria-live="polite"
        >
          <span className="sr-only">{t("positionLabel")} </span>
          {t("position", { n: current, total })}
        </p>
        <button
          type="button"
          className={control}
          aria-label={t("next")}
          data-testid="pdf-deck-next"
          disabled={current >= total}
          onClick={() => go(current + 1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </nav>
    </div>
  );
}

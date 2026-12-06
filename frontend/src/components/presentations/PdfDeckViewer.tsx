"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { canvasRenderScale, PdfPageCanvas, poolScale } from "@/components/pdf/PdfPageCanvas";
import { usePresentationPdf } from "@/components/pdf/usePdfDocument";
import { useFullscreen } from "@/hooks/useFullscreen";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { clampPage } from "@/lib/pdf/page-nav";
import type { PDFDocumentProxy } from "@/lib/pdf/pdfjs";
import { PageRenderPool, type RenderRequest } from "@/lib/pdf/render-pool";
import { swipeDirection } from "@/lib/pdf/swipe";
import { cn } from "@/lib/utils/cn";

export interface PdfDeckViewerProps {
  /** PDF fayl (ommaviy saqlash; pdf.js Range so'rovlari bilan faqat kerakli bo'laklarni oladi). */
  src: string;
  /** Serverdagi sahifalar soni: hujjat ochilguncha ko'rsatkichda. */
  pageCount?: number;
  title: string;
  /** «Orqaga» havolasi va Esc; `onBack` berilsa (admin oynasi) havola o'rniga tugma. */
  backHref?: string;
  onBack?: () => void;
  /** Sarlavha qatori o'ng tomonida qo'shimcha (masalan, admin «Yuklab olish»). */
  actions?: ReactNode;
  className?: string;
  /** Qaysi slayddan ochiladi (1 dan; admin eskizni bosganda). */
  initialPage?: number;
}

/** Joriy slayddan oldinga va orqaga shuncha slayd oldindan chizilib keshda turadi. */
const PREFETCH_RADIUS = 2;
/** Tayyor slaydlar keshi (LRU): telefonda kamroq — canvas xotirasi cheklangan. */
const POOL_CAPACITY = { coarse: 6, fine: 9 } as const;

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const control =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-35 motion-safe:active:scale-95";

/** Element o'lchami (butun px; `PdfPageCanvas` o'z o'lchamini xuddi shunday yaxlitlaydi). */
function useBoxSize() {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: Math.floor(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      }),
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, size] as const;
}

/**
 * Qo'shni slaydlar (±`PREFETCH_RADIUS`, yaqini oldin) joriy slayd bilan aynan bir xil masshtabda
 * keshga chiziladi — o'tilganda darhol ko'rinadi. Joriy slayd chizilib bo'lgach boshlanadi (birinchi
 * sahifa bilan raqobat qilmaydi). Eski so'rovlar yangilari berilgandan keyin bekor qilinadi:
 * hali kerak bo'lgan chizish to'xtab qayta boshlanmaydi.
 */
function usePrefetchNeighbours(
  doc: PDFDocumentProxy | null,
  pool: PageRenderPool | null,
  page: number,
  total: number,
  box: { width: number; height: number },
  enabled: boolean,
) {
  const previous = useRef<RenderRequest[]>([]);
  useEffect(() => {
    if (!doc || !pool || !enabled || !box.width || !box.height) return;
    let cancelled = false;
    void (async () => {
      const next: RenderRequest[] = [];
      for (let distance = 1; distance <= PREFETCH_RADIUS; distance += 1) {
        for (const target of [page + distance, page - distance]) {
          if (target < 1 || target > total) continue;
          try {
            const proxy = await doc.getPage(target);
            if (cancelled) break;
            const { scale, ratio } = canvasRenderScale(proxy.getViewport({ scale: 1 }), box, true);
            const request = pool.request(target, poolScale(scale, ratio), distance);
            request.promise.catch(() => undefined);
            next.push(request);
          } catch {
            // Oldindan chizish ixtiyoriy: bet ko'ringanda qayta chiziladi va xato o'shanda aytiladi.
          }
        }
      }
      if (cancelled) {
        for (const request of next) request.cancel();
        return;
      }
      for (const request of previous.current) request.cancel();
      previous.current = next;
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pool, page, total, box, enabled]);
  useEffect(
    () => () => {
      for (const request of previous.current) request.cancel();
      previous.current = [];
    },
    [pool],
  );
}

/** Eskiz: ro'yxatda ko'rinadigan bo'lganda (IntersectionObserver) chiziladi, kichik canvas. */
function Thumbnail({
  doc,
  page,
  total,
  active,
  onSelect,
}: {
  doc: PDFDocumentProxy;
  page: number;
  total: number;
  active: boolean;
  onSelect: (page: number) => void;
}) {
  const t = useTranslations("deck");
  const ref = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: "nearest" });
  }, [active]);
  return (
    <button
      ref={ref}
      type="button"
      onClick={() => onSelect(page)}
      aria-label={t("goToSlide", { n: page })}
      aria-current={active ? "true" : undefined}
      data-testid="pdf-deck-thumb"
      className={cn(
        "relative block w-full overflow-hidden rounded-md bg-white/5 p-1 ring-2 transition-colors focus-visible:outline-white",
        active ? "ring-white" : "ring-transparent hover:ring-white/40",
      )}
    >
      <div className="flex min-h-16 items-center justify-center">
        {visible && (
          <PdfPageCanvas
            doc={doc}
            pageNumber={page}
            label={t("pageLabel", { n: page, total })}
            // Asosiy slayd navbatidan (pool) alohida, past ustuvorlik bilan.
            priority={10 + page}
            onError={() => undefined}
          />
        )}
      </div>
      <span className="absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1.5 text-xs font-semibold text-white tabular-nums">
        {page}
      </span>
    </button>
  );
}

function StageLoading() {
  const t = useTranslations("deck");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="absolute inset-0 flex items-center justify-center"
      data-testid="pdf-deck-loading"
    >
      <div className="aspect-video w-full max-w-3xl animate-pulse rounded-md bg-white/10" />
    </div>
  );
}

/** Haqiqiy xato (fayl ochilmadi yoki sahifa chizilmadi): aniq xabar, «Qayta urinish», qaytish. */
function StageError({
  onRetry,
  backHref,
  onBack,
}: {
  onRetry: () => void;
  backHref?: string;
  onBack?: () => void;
}) {
  const t = useTranslations("deck");
  const secondary =
    "inline-flex min-h-11 items-center rounded-full px-5 text-sm font-medium text-white/80 underline-offset-4 hover:text-white hover:underline focus-visible:outline-white";
  return (
    <div
      role="alert"
      className="flex h-full flex-col items-center justify-center gap-4 px-4"
      data-testid="pdf-deck-error"
    >
      <p className="max-w-md text-center text-sm text-red-200">{t("pdfError")}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-11 items-center rounded-full bg-white px-5 text-sm font-semibold text-neutral-950 hover:bg-white/90 focus-visible:outline-white"
          data-testid="pdf-deck-retry"
        >
          {t("retry")}
        </button>
        {onBack ? (
          <button type="button" onClick={onBack} className={secondary}>
            {t("backToBook")}
          </button>
        ) : (
          backHref && (
            <Link href={backHref} className={secondary} data-testid="pdf-deck-error-back">
              {t("backToBook")}
            </Link>
          )
        )}
      </div>
    </div>
  );
}

/**
 * PDF taqdimot: fayl brauzerda pdf.js bilan sahifama-sahifa canvas'ga chiziladi (server rasm
 * tayyorlamaydi — «tayyorlanmoqda» holati yo'q). Har sahifa — bitta slayd, ekranga sig'ib
 * (`contain`). Birinchi sahifa darrov, qo'shni ±2 sahifa fonda keshga (`PageRenderPool`, LRU),
 * eskizlar paneli faqat ko'rinayotgan eskizlarni chizadi. ←/→ (PageUp/PageDown, Space), Home/End,
 * F — to'liq ekran, Esc — orqaga; telefonda swipe. Piksel zichligi ≤ 2.
 */
export function PdfDeckViewer({
  src,
  pageCount = 0,
  title,
  backHref,
  onBack,
  actions,
  className,
  initialPage = 1,
}: PdfDeckViewerProps) {
  const t = useTranslations("deck");
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  const document_ = usePresentationPdf(src);
  const { doc } = document_;
  const total = Math.max(doc?.numPages ?? pageCount, 1);
  const [page, setPage] = useState(initialPage);
  const current = clampPage(page, total);
  const [renderFailed, setRenderFailed] = useState(false);
  const [rendered, setRendered] = useState<number | null>(null);
  const [thumbsOpen, setThumbsOpen] = useState(false);
  const [setStage, stage] = useBoxSize();

  const pool = useMemo(() => {
    if (!doc) return null;
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
    return new PageRenderPool(doc, coarse ? POOL_CAPACITY.coarse : POOL_CAPACITY.fine);
  }, [doc]);
  useEffect(() => () => pool?.clear(), [pool]);
  usePrefetchNeighbours(doc, pool, current, total, stage, rendered === current);

  const back = useCallback(() => {
    if (onBack) onBack();
    else if (backHref) router.push(backHref);
  }, [onBack, backHref, router]);

  const go = useCallback((next: number) => setPage(clampPage(next, total)), [total]);

  const retry = () => {
    setRenderFailed(false);
    setRendered(null);
    document_.reload();
  };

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
      else if (key === "Escape" && !fullscreen.active) back();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, current, total, fullscreen.supported, fullscreen.active, toggleFullscreen, back]);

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

  const failed = (document_.error !== null && !doc) || renderFailed;

  return (
    <div
      ref={rootRef}
      className={cn("flex h-dvh flex-col overflow-hidden bg-neutral-950 text-white", className)}
      data-testid="pdf-deck-viewer"
    >
      <header className="flex items-center gap-2 px-3 py-2 sm:px-4">
        {onBack || !backHref ? (
          <button
            type="button"
            onClick={back}
            className={control}
            aria-label={t("back")}
            title={t("back")}
            data-testid="pdf-deck-back"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
        ) : (
          <Link
            href={backHref}
            className={control}
            aria-label={t("back")}
            title={t("back")}
            data-testid="pdf-deck-back"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        )}
        <button
          type="button"
          onClick={() => setThumbsOpen((open) => !open)}
          aria-label={t("thumbnails")}
          title={t("thumbnails")}
          aria-pressed={thumbsOpen}
          aria-controls="pdf-deck-thumbs"
          disabled={!doc}
          className={control}
          data-testid="pdf-deck-thumbs-toggle"
        >
          <LayoutGrid className="size-5" aria-hidden />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-center text-sm font-medium">{title}</h1>
        {actions}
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

      <div className="relative flex min-h-0 flex-1">
        {thumbsOpen && doc && (
          <nav
            id="pdf-deck-thumbs"
            aria-label={t("thumbnails")}
            className="absolute inset-y-0 left-0 z-10 w-32 overflow-y-auto bg-neutral-900/95 p-2 sm:static sm:w-44 sm:bg-neutral-900/60"
            data-testid="pdf-deck-thumbs"
          >
            <ol className="flex flex-col gap-2">
              {Array.from({ length: total }, (_, index) => (
                <li key={index}>
                  <Thumbnail
                    doc={doc}
                    page={index + 1}
                    total={total}
                    active={index + 1 === current}
                    onSelect={(target) => {
                      go(target);
                      // Telefonda panel slaydni yopib turadi: tanlangach yopiladi.
                      if (window.matchMedia?.("(max-width: 639px)")?.matches) setThumbsOpen(false);
                    }}
                  />
                </li>
              ))}
            </ol>
          </nav>
        )}

        <div
          className="relative min-h-0 min-w-0 flex-1 touch-pan-y px-2 select-none sm:px-6"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (touch.current = null)}
        >
          {failed ? (
            <StageError onRetry={retry} backHref={backHref} onBack={onBack} />
          ) : (
            <div
              ref={setStage}
              className="size-full"
              onContextMenu={(event) => event.preventDefault()}
            >
              {doc && pool && (
                <PdfPageCanvas
                  doc={doc}
                  pool={pool}
                  fit="contain"
                  pageNumber={current}
                  current
                  label={t("pageLabel", { n: current, total })}
                  onRendered={() => setRendered(current)}
                  onError={() => setRenderFailed(true)}
                />
              )}
              {rendered === null && <StageLoading />}
            </div>
          )}
        </div>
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

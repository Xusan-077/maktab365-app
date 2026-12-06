"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { PdfPageCanvas } from "@/components/pdf/PdfPageCanvas";
import { usePresentationPdf } from "@/components/pdf/usePdfDocument";
import { useFullscreen } from "@/hooks/useFullscreen";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { clampPage } from "@/lib/pdf/page-nav";
import { swipeDirection } from "@/lib/pdf/swipe";
import { cn } from "@/lib/utils/cn";

/** Slayd rasmi (`presentation.pages`): backend PDF sahifasidan chizgan WebP. */
export interface DeckPageImage {
  url: string;
  width: number;
  height: number;
}

export type PdfDeckSource =
  /** O'quvchi: faqat sahifa rasmlari — PDF faylning o'zi brauzerga berilmaydi. */
  | { kind: "images"; pages: readonly DeckPageImage[] }
  /** Admin paneli: asl PDF (pdf.js, canvas). */
  | { kind: "pdf"; src: string; pageCount: number };

export interface PdfDeckViewerProps {
  source: PdfDeckSource;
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

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const control =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-white disabled:pointer-events-none disabled:opacity-35 motion-safe:active:scale-95";

/** Admin: asl PDF sahifasi canvas'da (pdf.js Range so'rovlari bilan, faqat joriy sahifa). */
function PdfStage({ src, page, total }: { src: string; page: number; total: number }) {
  const t = useTranslations("deck");
  const document_ = usePresentationPdf(src);
  const { doc } = document_;
  const [renderFailed, setRenderFailed] = useState(false);
  const retry = () => {
    setRenderFailed(false);
    document_.reload();
  };
  if ((document_.error && !doc) || renderFailed) return <StageError onRetry={retry} />;
  if (!doc) return <StageLoading />;
  return (
    <PdfPageCanvas
      doc={doc}
      fit="contain"
      pageNumber={page}
      label={t("pageLabel", { n: page, total })}
      onError={() => setRenderFailed(true)}
    />
  );
}

/**
 * O'quvchi: sahifa rasmi. Kontekst menyu va sudrash o'chirilgan — bu himoya emas (rasm baribir
 * brauzerda), lekin tasodifiy «saqlash»ni qiyinlashtiradi; PDF faylning o'zi esa umuman berilmaydi.
 */
function ImageStage({ pages, page }: { pages: readonly DeckPageImage[]; page: number }) {
  const t = useTranslations("deck");
  const [failed, setFailed] = useState<string | null>(null);
  const item = pages[page - 1];
  if (!item) return <StageLoading />;
  if (failed === item.url) return <StageError onRetry={() => setFailed(null)} />;
  const next = pages[page];
  return (
    <div className="flex h-full items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element -- tashqi saqlash domeni */}
      <img
        key={item.url}
        src={item.url}
        width={item.width}
        height={item.height}
        alt={t("pageLabel", { n: page, total: pages.length })}
        draggable={false}
        onContextMenu={(event) => event.preventDefault()}
        onError={() => setFailed(item.url)}
        className="max-h-full max-w-full rounded-sm object-contain shadow-2xl select-none"
        data-testid="pdf-deck-image"
      />
      {/* Keyingi slayd oldindan yuklanadi (bosilganda kutilmaydi). */}
      {next && <link rel="preload" as="image" href={next.url} />}
    </div>
  );
}

function StageLoading() {
  const t = useTranslations("deck");
  return (
    <div
      role="status"
      aria-label={t("loading")}
      className="flex h-full items-center justify-center"
    >
      <div className="aspect-video w-full max-w-3xl animate-pulse rounded-md bg-white/10" />
    </div>
  );
}

function StageError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("deck");
  return (
    <div role="alert" className="flex h-full flex-col items-center justify-center gap-3">
      <p className="text-center text-sm text-red-300">{t("loadError")}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-11 items-center rounded-full bg-white/10 px-5 text-sm font-medium hover:bg-white/20 focus-visible:outline-white"
      >
        {t("retry")}
      </button>
    </div>
  );
}

/**
 * PDF taqdimot: har sahifa — bitta slayd, ekranga sig'ib (`contain`). O'quvchi sahifa rasmlarini
 * ko'radi (PDF fayl berilmaydi), admin — asl PDF'ni (pdf.js). ←/→ (PageUp/PageDown, Space),
 * Home/End, F — to'liq ekran, Esc — orqaga; telefonda swipe.
 */
export function PdfDeckViewer({
  source,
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
  const total = Math.max(source.kind === "images" ? source.pages.length : source.pageCount, 1);
  const [page, setPage] = useState(initialPage);
  const current = clampPage(page, total);
  const back = useCallback(() => {
    if (onBack) onBack();
    else if (backHref) router.push(backHref);
  }, [onBack, backHref, router]);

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

      <div
        className="min-h-0 flex-1 touch-pan-y px-2 select-none sm:px-6"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (touch.current = null)}
      >
        {source.kind === "images" ? (
          <ImageStage pages={source.pages} page={current} />
        ) : (
          <PdfStage src={source.src} page={current} total={total} />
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

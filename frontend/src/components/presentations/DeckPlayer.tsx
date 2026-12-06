"use client";

import "katex/dist/katex.min.css";
import "./deck.css";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize, Minimize } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { useFullscreen } from "@/hooks/useFullscreen";
import { usePresentationProgress } from "@/hooks/usePresentationProgress";
import { Link, usePathname, useRouter } from "@/lib/i18n/navigation";
import { swipeDirection } from "@/lib/pdf/swipe";
import { startIndex, summarizeProgress } from "@/lib/presentations/progress";
import { presentationQueries } from "@/lib/presentations/queries";
import { deckTheme } from "@/lib/presentations/themes";
import { cn } from "@/lib/utils/cn";
import { viewerTheme } from "@/lib/presentation-demo/theme";
import { DeckSlide } from "./DeckSlide";

/** Tayyor HTML taqdimot ko'rgichi (kollaj shriftlari bilan) faqat kerak bo'lganda yuklanadi. */
const HtmlDeckViewer = dynamic(() =>
  import("@/components/presentation-demo/HtmlDeckViewer").then((mod) => mod.HtmlDeckViewer),
);

/** PDF taqdimot ko'rgichi (sahifa rasmlari) faqat brauzerda va faqat kerak bo'lganda yuklanadi. */
const PdfDeckViewer = dynamic(() => import("./PdfDeckViewer").then((mod) => mod.PdfDeckViewer), {
  ssr: false,
});

/** PDF slaydlari tayyorlanayotganda holat shu oraliqda so'raladi. */
const PREPARING_POLL_MS = 4000;

const isPdfPreparing = (
  presentation: { source: string; pages: readonly unknown[] } | null | undefined,
) => presentation?.source === "pdf" && presentation.pages.length === 0;

export interface DeckPlayerProps {
  /** Mavzu = mundarija bo'limi id'si. */
  chapterId: string;
  topicTitle: string;
  bookTitle: string;
  /** O'qish oynasi (mavzu beti): «orqaga» va Esc shu yerga qaytaradi. */
  backHref: string;
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
const isPressable = (target: EventTarget | null) =>
  target instanceof HTMLElement && ["BUTTON", "A", "SUMMARY"].includes(target.tagName);

const BAR_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-(--deck-ink)/10 disabled:pointer-events-none disabled:opacity-35";

/**
 * Interaktiv mavzu prezentatsiyasi (`GET topics/{bo'lim}/presentation/`): fan temasi, 16:10 ga
 * yaqin «qog'oz» slayd, pastda progress segmentlari va oldingi/keyingi. ← → Space (Shift+Space —
 * orqaga), Home/End, F — butun ekran, Esc — o'qish oynasiga; swipe. Joriy slayd URL'da
 * (`?slayd=N`); URL'siz ochilsa — kirgan foydalanuvchining oxirgi slaydidan.
 */
export function DeckPlayer({ chapterId, topicTitle, bookTitle, backHref }: DeckPlayerProps) {
  const t = useTranslations("deck");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const stageRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(stageRef);
  const query = useQuery({
    ...presentationQueries.topic(chapterId),
    // PDF slaydlari serverda rasmga aylanayotgan bo'lsa — tayyor bo'lguncha qayta so'raladi.
    refetchInterval: (current) => (isPdfPreparing(current.state.data) ? PREPARING_POLL_MS : false),
  });
  const presentation = query.data ?? null;
  const slides = presentation?.slides ?? [];
  const count = slides.length;
  const { progress, ready, savedLastSlide, visit, recordQuiz } =
    usePresentationProgress(presentation);

  const urlParam = searchParams.get("slayd");
  // URL'siz ochilganda bir marta: saqlangan oxirgi slayd (render paytida, effektsiz).
  const [resumed, setResumed] = useState<number | null>(null);
  if (ready && count > 0 && resumed === null) setResumed(startIndex(null, savedLastSlide, count));
  const urlIndex = urlParam !== null ? startIndex(urlParam, null, count) : (resumed ?? 0);
  // Tez bosishlarda URL kechikadi: so'ralgan slayd URL yetguncha ko'rsatiladi.
  const [pending, setPending] = useState<number | null>(null);
  if (pending !== null && urlParam !== null && pending === urlIndex) setPending(null);
  const index = pending ?? urlIndex;
  const slide = slides[index];

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      const target = Math.min(count - 1, Math.max(0, next));
      setPending(target);
      router.replace(`${pathname}?slayd=${target + 1}`, { scroll: false });
    },
    [count, pathname, router],
  );

  useEffect(() => {
    if (ready && slide) visit(index);
  }, [ready, slide, index, visit]);

  // Yangi slaydda kontent tepadan boshlanadi.
  const paperRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    paperRef.current?.scrollTo?.({ top: 0 });
  }, [index]);

  const toggleFullscreen = fullscreen.toggle;
  // PDF/HTML taqdimotning o'z ko'rgichi klaviaturani o'zi boshqaradi (bu yerdagisi ularni bosardi).
  const ownKeys = presentation !== null && presentation.source !== "template";
  useEffect(() => {
    if (ownKeys) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      const space = event.key === " " && !isPressable(event.target);
      if (event.key === "ArrowRight" || event.key === "PageDown" || (space && !event.shiftKey)) {
        event.preventDefault();
        go(index + 1);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp" || (space && event.shiftKey)) {
        event.preventDefault();
        go(index - 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        go(0);
      } else if (event.key === "End") {
        event.preventDefault();
        go(count - 1);
      } else if (event.key.toLowerCase() === "f" && fullscreen.supported) {
        event.preventDefault();
        toggleFullscreen();
      } else if (event.key === "Escape" && !fullscreen.active) {
        // To'liq ekranda Esc'ni brauzer o'zi oladi (chiqadi); oddiy holatda — o'qish oynasiga.
        router.push(backHref);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    ownKeys,
    go,
    index,
    count,
    toggleFullscreen,
    fullscreen.supported,
    fullscreen.active,
    router,
    backHref,
  ]);

  // Swipe faqat sensor/qalamda va interaktiv element ustida boshlanmaganda (slayder, grafik).
  const touch = useRef<{ x: number; y: number; at: number } | null>(null);
  const onPointerDown = (event: PointerEvent) => {
    const target = event.target as HTMLElement;
    touch.current =
      event.pointerType === "mouse" || target.closest("input, svg, button, a")
        ? null
        : { x: event.clientX, y: event.clientY, at: event.timeStamp };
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
    if (direction === "next") go(index + 1);
    if (direction === "prev") go(index - 1);
  };

  const onQuizScore = useCallback(
    (slideId: string, score: number, total: number) => {
      if (ready) recordQuiz(slideId, score, total);
    },
    [ready, recordQuiz],
  );

  // Admin yuklagan PDF taqdimot: sahifalar rasmlari (PDF faylning o'zi o'quvchiga berilmaydi).
  if (presentation?.source === "pdf" && presentation.pages.length > 0) {
    return (
      <PdfDeckViewer
        source={{ kind: "images", pages: presentation.pages }}
        title={topicTitle}
        backHref={backHref}
      />
    );
  }

  // Admin yuklagan tayyor HTML taqdimot: o'z ko'rgichi (sandbox iframe), slaydlar fayl ichida.
  if (presentation?.source === "html" && presentation.html_url) {
    return (
      <HtmlDeckViewer
        deck={{
          src: presentation.html_url,
          title: topicTitle,
          theme: viewerTheme(presentation.theme),
          slides: presentation.slide_count,
        }}
        sandboxed
        backHref={backHref}
      />
    );
  }

  let body;
  if (query.isPending) {
    body = (
      <div role="status" aria-label={t("loading")} className="flex flex-1 items-center p-4">
        <Skeleton className="mx-auto aspect-video w-full max-w-5xl" />
      </div>
    );
  } else if (isPdfPreparing(presentation)) {
    body = (
      <div
        role="status"
        className="flex flex-1 flex-col items-center justify-center gap-4 p-6"
        data-testid="deck-preparing"
      >
        <span
          aria-hidden
          className="size-8 animate-spin rounded-full border-3 border-(--deck-accent)/25 border-t-(--deck-accent) motion-reduce:animate-none"
        />
        <p className="max-w-md text-center text-(--deck-muted)">{t("preparing")}</p>
        <Link
          href={backHref}
          className="text-sm font-semibold text-(--deck-accent) underline-offset-4 hover:underline"
        >
          {t("back")}
        </Link>
      </div>
    );
  } else if (query.error || !slide) {
    body = (
      <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-4 p-6">
        <p className="text-center text-(--deck-muted)">
          {query.error ? t("loadError") : t("empty")}
        </p>
        <Link
          href={backHref}
          className="inline-flex h-11 items-center rounded-xl bg-(--deck-accent) px-4 text-sm font-bold text-(--deck-on-accent)"
        >
          {t("back")}
        </Link>
      </div>
    );
  } else {
    body = (
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-2 pb-3 sm:px-5">
        <div
          className="flex min-h-0 flex-1 touch-pan-y justify-center"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (touch.current = null)}
        >
          <section
            key={slide.id}
            ref={paperRef}
            aria-roledescription={t("slideRole")}
            aria-label={t("position", { n: index + 1, total: count })}
            data-testid="deck-slide"
            data-slide-type={slide.type}
            className="deck-paper flex w-full max-w-6xl flex-col overflow-y-auto rounded-3xl border border-(--deck-ink)/10 bg-(--deck-bg) px-5 py-6 shadow-[0_22px_50px_-30px_rgb(30_25_10/0.5)] sm:px-10 sm:py-8"
          >
            <DeckSlide
              slide={slide}
              onQuizScore={onQuizScore}
              summary={slide.type === "goodbye" ? summarizeProgress(progress, slides) : undefined}
            />
          </section>
        </div>

        <nav aria-label={t("navigation")} className="mx-auto flex w-full max-w-6xl flex-col gap-2">
          <div aria-hidden className="flex gap-1" data-testid="deck-segments">
            {slides.map((item, itemIndex) => (
              <span
                key={item.id}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  itemIndex === index
                    ? "bg-(--deck-accent)"
                    : progress.completed.includes(item.id) || itemIndex < index
                      ? "bg-(--deck-accent)/45"
                      : "bg-(--deck-ink)/12",
                )}
              />
            ))}
          </div>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              aria-label={t("prev")}
              data-testid="deck-prev"
              disabled={index === 0}
              onClick={() => go(index - 1)}
              className={BAR_BUTTON}
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <p
              aria-live="polite"
              data-testid="deck-position"
              className="min-w-16 text-center text-sm font-bold tabular-nums"
            >
              <span className="sr-only">{t("positionLabel")} </span>
              {t("position", { n: index + 1, total: count })}
            </p>
            <button
              type="button"
              aria-label={t("next")}
              data-testid="deck-next"
              disabled={index >= count - 1}
              onClick={() => go(index + 1)}
              className={cn(
                BAR_BUTTON,
                "bg-(--deck-accent) text-(--deck-on-accent) hover:bg-(--deck-accent) hover:brightness-110",
              )}
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </nav>
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      data-testid="deck-player"
      data-deck-theme={deckTheme(presentation?.theme)}
      className="deck font-ui flex h-dvh flex-col bg-(--deck-page) text-(--deck-ink)"
    >
      <header className="flex h-14 shrink-0 items-center gap-2 px-2 sm:px-4">
        <Link href={backHref} aria-label={t("back")} className={BAR_BUTTON}>
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[0.9375rem] font-bold">{topicTitle}</h1>
          <p className="truncate text-xs text-(--deck-muted)">
            {t("subtitle", { book: bookTitle })}
          </p>
        </div>
        {presentation?.status === "draft" && (
          <span
            data-testid="deck-draft"
            className="rounded-full bg-(--deck-hl) px-3 py-1 text-xs font-extrabold text-(--deck-ink)"
          >
            {t("draft")}
          </span>
        )}
        {fullscreen.supported && (
          <button
            type="button"
            aria-label={t(fullscreen.active ? "exitFullscreen" : "fullscreen")}
            aria-pressed={fullscreen.active}
            aria-keyshortcuts="F"
            onClick={toggleFullscreen}
            className={BAR_BUTTON}
          >
            {fullscreen.active ? (
              <Minimize className="size-5" aria-hidden />
            ) : (
              <Maximize className="size-5" aria-hidden />
            )}
          </button>
        )}
      </header>
      {body}
    </div>
  );
}

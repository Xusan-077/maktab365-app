"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFullscreen } from "@/hooks/useFullscreen";
import type { DeckSlide } from "@/lib/template-decks/schema";
import { paginateDeck } from "@/lib/template-decks/split";
import { swipeDirection } from "@/lib/pdf/swipe";
import { cn } from "@/lib/utils/cn";
import type { DeckTemplate } from "@/presentation-templates/types";
import { DeckSlideView } from "./DeckSlideView";
import { DeckStage } from "./DeckStage";

export interface DeckPlayerProps {
  slides: DeckSlide[];
  template: DeckTemplate;
  topic: string;
  /** Boshlang'ich sahifa (0 dan). */
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  /**
   * Klaviatura: `window` — butun sahifada (ochiq sahifa); `focus` — faqat pleer fokusda bo'lsa
   * (admin ko'rib chiqishi: forma maydonlaridagi o'qlar buzilmasin).
   */
  keyboard?: "window" | "focus";
  className?: string;
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const isInteractive = (target: EventTarget | null) =>
  target instanceof HTMLElement && Boolean(target.closest("button, a, input, select, textarea"));

const control =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface text-foreground transition-colors hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600 disabled:pointer-events-none disabled:opacity-40";

/**
 * Shablonli taqdimot pleeri: oldingi/keyingi, ←/→ (+ Space, PageUp/Down, Home/End, F), mobilda
 * swipe, to'liq ekran va slayd raqami. Katta slaydlar `paginateDeck` bilan sahifalarga bo'linadi.
 */
export function DeckPlayer({
  slides,
  template,
  topic,
  initialIndex = 0,
  onIndexChange,
  keyboard = "window",
  className,
}: DeckPlayerProps) {
  const t = useTranslations("templateDecks.player");
  const pages = useMemo(() => paginateDeck(slides), [slides]);
  const last = Math.max(0, pages.length - 1);
  const [rawIndex, setIndex] = useState(initialIndex);
  const index = Math.min(Math.max(rawIndex, 0), last);
  const rootRef = useRef<HTMLDivElement>(null);
  const swipeStart = useRef<{ x: number; y: number; at: number } | null>(null);
  const { active: fullscreen, supported, toggle } = useFullscreen(rootRef);

  const go = useCallback(
    (to: number) => {
      const next = Math.min(Math.max(to, 0), last);
      setIndex(next);
      onIndexChange?.(next);
    },
    [last, onIndexChange],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTypingTarget(event.target)) return;
      if (keyboard === "focus" && !rootRef.current?.contains(event.target as Node)) return;
      // Fokus tugmada bo'lsa Space/Enter tugmaning o'ziga (variant tanlash) tegishli.
      const onButton = event.target instanceof HTMLElement && event.target.closest("button, a");
      switch (event.key) {
        case "ArrowRight":
        case "PageDown":
          go(index + 1);
          break;
        case "ArrowLeft":
        case "PageUp":
          go(index - 1);
          break;
        case " ":
          if (onButton) return;
          go(index + (event.shiftKey ? -1 : 1));
          break;
        case "Home":
          go(0);
          break;
        case "End":
          go(last);
          break;
        case "f":
        case "F":
          if (!supported) return;
          toggle();
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, keyboard, last, supported, toggle]);

  const onPointerDown = (event: PointerEvent) => {
    swipeStart.current = isInteractive(event.target)
      ? null
      : { x: event.clientX, y: event.clientY, at: event.timeStamp };
  };
  const onPointerUp = (event: PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || event.pointerType === "mouse") return;
    const direction = swipeDirection(
      event.clientX - start.x,
      event.clientY - start.y,
      event.timeStamp - start.at,
    );
    if (direction) go(index + (direction === "next" ? 1 : -1));
  };

  const page = pages[index];
  if (!page) return null;

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription={t("carousel")}
      aria-label={t("label", { topic })}
      tabIndex={keyboard === "focus" ? 0 : undefined}
      className={cn("flex flex-col gap-3 outline-none", fullscreen && "td-fs", className)}
    >
      <div
        className="td-root"
        style={{ touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipeStart.current = null)}
      >
        <DeckStage
          theme={template.theme}
          variant={page.slideIndex === 0 && page.slide.type === "title" ? "cover" : "content"}
        >
          <DeckSlideView key={index} page={page} topic={topic} />
        </DeckStage>
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          className={control}
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label={t("prev")}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <p
            className={cn(
              "text-sm font-semibold tabular-nums",
              fullscreen ? "text-white" : "text-foreground",
            )}
            aria-live="polite"
          >
            {t("counter", { current: index + 1, total: pages.length })}
          </p>
          <div
            className="bg-subtle h-1.5 w-full max-w-xs overflow-hidden rounded-full"
            role="presentation"
          >
            <div
              className="h-full rounded-full transition-[width] duration-200"
              style={{
                width: `${((index + 1) / pages.length) * 100}%`,
                background: template.theme.colors.primary,
              }}
            />
          </div>
        </div>
        <div className="flex items-center gap-2">
          {supported && (
            <button
              type="button"
              className={control}
              onClick={toggle}
              aria-label={fullscreen ? t("exitFullscreen") : t("fullscreen")}
              aria-pressed={fullscreen}
            >
              {fullscreen ? (
                <Minimize2 className="size-5" aria-hidden="true" />
              ) : (
                <Maximize2 className="size-5" aria-hidden="true" />
              )}
            </button>
          )}
          <button
            type="button"
            className={control}
            onClick={() => go(index + 1)}
            disabled={index === last}
            aria-label={t("next")}
          >
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

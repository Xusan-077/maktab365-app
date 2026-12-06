"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Maximize, Minimize } from "lucide-react";
import { useTranslations } from "next-intl";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useFullscreen } from "@/hooks/useFullscreen";
import { Link, useRouter } from "@/lib/i18n/navigation";
import { getTheme, themeStyle, type DemoThemeId } from "@/lib/presentation-demo/theme";
import { cn } from "@/lib/utils/cn";
import { COLLAGE_FONT_VARIABLES } from "./collage-fonts";
import { SlideStage } from "./SlideStage";

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const BAR_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-(--pd-frame-ink) transition-colors hover:bg-(--pd-frame-line) disabled:pointer-events-none disabled:opacity-35 [@media(max-height:500px)]:size-9";

/** Sahna atrofidagi bo'shliq (px): kichik ekranda kamroq. */
function useStageMargin(): number {
  return useSyncExternalStore(
    subscribeResize,
    () => (Math.min(window.innerWidth, window.innerHeight) < 600 ? 10 : 24),
    () => 24,
  );
}
function subscribeResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

const noopSubscribe = () => () => undefined;

/** Ko'rgich boshqaradigan tugmalar: sahna ichidagi iframe ham shularni yuboradi (`HtmlDeckViewer`). */
export const VIEWER_KEYS = [
  "ArrowRight",
  "ArrowLeft",
  "PageDown",
  "PageUp",
  "Home",
  "End",
  "f",
  "F",
  "Escape",
];

/**
 * Har qanday taqdimot ko'rgichining umumiy qobig'i (JSON slaydlar ham, tayyor HTML ham): 1920×1080 sahna
 * mavjud maydonga sig'diriladi, boshqaruv paneli — sahnadan TASHQARIDA, pastda: oldingi/keyingi,
 * bosiladigan progress, slayd raqami, tema, to'liq ekran. Klaviatura: ← → (PageUp/PageDown), Home/End,
 * F — to'liq ekran. Slaydni almashtirish qanday bo'lishini (`onGo`) ko'rgichning o'zi hal qiladi.
 */
export function ViewerShell({
  title,
  theme: themeId,
  count,
  index,
  onGo,
  backHref,
  children,
}: {
  title: string;
  theme: DemoThemeId;
  count: number;
  index: number;
  onGo: (next: number) => void;
  /** Berilsa: paneldagi «orqaga» havolasi va Esc (to'liq ekrandan tashqarida) shu yerga qaytaradi. */
  backHref?: string;
  /** Sahna ichidagi kontent (1920×1080 koordinatalarda). */
  children: ReactNode;
}) {
  const t = useTranslations("presentationDemo");
  const router = useRouter();
  const theme = getTheme(themeId);
  const rootRef = useRef<HTMLDivElement>(null);
  const fullscreen = useFullscreen(rootRef);
  // Fullscreen API'ni faqat brauzerda bilamiz — SSR bilan mos bo'lishi uchun hydration'dan keyin.
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const canFullscreen = hydrated && fullscreen.supported;
  const stageMargin = useStageMargin();
  const go = (next: number) => onGo(Math.min(count - 1, Math.max(0, next)));

  const toggleFullscreen = fullscreen.toggle;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      const to = (next: number) => {
        event.preventDefault();
        const target = Math.min(count - 1, Math.max(0, next));
        if (target !== index) onGo(target);
      };
      if (event.key === "ArrowRight" || event.key === "PageDown") to(index + 1);
      else if (event.key === "ArrowLeft" || event.key === "PageUp") to(index - 1);
      else if (event.key === "Home") to(0);
      else if (event.key === "End") to(count - 1);
      else if (event.key.toLowerCase() === "f" && canFullscreen) {
        event.preventDefault();
        toggleFullscreen();
      } else if (event.key === "Escape" && backHref && !fullscreen.active) {
        router.push(backHref);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onGo, index, count, canFullscreen, toggleFullscreen, backHref, fullscreen.active, router]);

  return (
    <div
      ref={rootRef}
      className={cn(
        COLLAGE_FONT_VARIABLES,
        "flex h-dvh flex-col overflow-hidden bg-(--pd-frame) text-(--pd-frame-ink) [font-synthesis-weight:none]",
      )}
      style={{ ...themeStyle(theme), fontFamily: "var(--pd-font-body)" }}
      data-theme-id={theme.id}
      data-testid="presentation-viewer"
    >
      <h1 className="sr-only">{title}</h1>
      <div className="min-h-0 min-w-0 flex-1">
        <SlideStage label={t("goTo", { n: index + 1 })} margin={stageMargin}>
          {children}
        </SlideStage>
      </div>

      {/* Boshqaruv paneli sahnadan tashqarida, pastda: hech narsa sahnani yopmaydi. */}
      <nav
        aria-label={t("slides")}
        className="flex h-16 shrink-0 items-center gap-1.5 border-t border-(--pd-frame-line) px-2 pb-[env(safe-area-inset-bottom)] sm:gap-3 sm:px-4 [@media(max-height:500px)]:h-11"
        data-testid="slide-controls"
      >
        {backHref && (
          <Link
            href={backHref}
            className={BAR_BUTTON}
            aria-label={t("back")}
            title={t("back")}
            data-testid="slide-back"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
        )}
        <p className="hidden max-w-[16rem] min-w-0 truncate text-sm font-bold lg:block">{title}</p>
        <button
          type="button"
          className={BAR_BUTTON}
          onClick={() => go(index - 1)}
          disabled={index === 0}
          aria-label={t("prev")}
          data-testid="slide-prev"
        >
          <ChevronLeft className="size-6" aria-hidden />
        </button>
        <ol className="flex min-w-0 flex-1 items-center gap-1">
          {Array.from({ length: count }, (_, slideIndex) => (
            <li key={slideIndex} className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => go(slideIndex)}
                aria-label={t("goTo", { n: slideIndex + 1 })}
                aria-current={slideIndex === index ? "step" : undefined}
                className="group flex h-8 w-full items-center"
              >
                <span
                  className={cn(
                    "h-1.5 w-full rounded-full transition-colors",
                    slideIndex <= index
                      ? "bg-(--pd-accent)"
                      : "bg-(--pd-frame-line) group-hover:bg-(--pd-frame-muted)",
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          className={BAR_BUTTON}
          onClick={() => go(index + 1)}
          disabled={index >= count - 1}
          aria-label={t("next")}
          data-testid="slide-next"
        >
          <ChevronRight className="size-6" aria-hidden />
        </button>
        <span
          className="min-w-[3.25rem] text-center text-sm font-bold text-(--pd-frame-muted) tabular-nums"
          aria-live="polite"
          data-testid="slide-position"
        >
          {t("position", { n: index + 1, total: count })}
        </span>
        <ThemeToggle className="text-(--pd-frame-ink) hover:bg-(--pd-frame-line)" />
        {canFullscreen ? (
          <button
            type="button"
            className={BAR_BUTTON}
            onClick={toggleFullscreen}
            aria-label={fullscreen.active ? t("exitFullscreen") : t("fullscreen")}
            title={fullscreen.active ? t("exitFullscreen") : t("fullscreen")}
          >
            {fullscreen.active ? (
              <Minimize className="size-5" aria-hidden />
            ) : (
              <Maximize className="size-5" aria-hidden />
            )}
          </button>
        ) : null}
      </nav>
    </div>
  );
}

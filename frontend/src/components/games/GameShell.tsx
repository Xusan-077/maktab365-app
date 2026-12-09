"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Maximize, Minimize, Volume2, VolumeX, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFullscreen } from "@/hooks/useFullscreen";
import { useSound } from "@/hooks/useSound";
import { GAME_KEYS, type GameId } from "@/lib/games/config";
import { gameExitHref } from "@/lib/games/teacher";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { useGameStore } from "@/stores/game.store";
import { ImageZoomProvider } from "./ImageZoomContext";

/** Uchala o'yinda bir xil tugma: oq doira, pastki chiziq. */
const control =
  "focus-visible:ring-game-indigo/50 text-game-boot inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_2px_0_var(--color-game-brand-ring)] transition-transform duration-150 hover:-translate-y-px focus-visible:ring-4 focus-visible:outline-none active:translate-y-px min-[721px]:size-10";

/** To'liq ekrandan chiqish (o'yindan chiqilganda). */
const leaveFullscreen = () => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
};

/**
 * O'yin ekrani qobig'i (proyektor uchun): rang `data-game` dan. Boshqaruv uchala o'yinda bir xil —
 * o'ng tepa burchakda ovoz, to'liq ekran va chiqish (`data-testid="game-tools"`); o'yin sarlavhasi
 * shu burchakni bo'sh qoldiradi. To'liq ekran butun sahifaga (`<html>`): o'yin «O'yinni boshlash»
 * bilan to'liq ekranda ochiladi va natija sahifasiga o'tganda ham saqlanadi.
 */
export function GameShell({
  game,
  theme,
  exitHref,
  header,
  className,
  onImageZoom,
  children,
}: {
  /** Mavzu o'yinlari. «So'z o'yini» uchun o'rniga `theme` beriladi. */
  game?: GameId;
  /** `data-game` rang mavzusi. */
  theme?: "words";
  exitHref?: string;
  header: ReactNode;
  className?: string;
  /** Savol rasmi kattalashtirildi/yopildi (Arqon taymeri pauzasi uchun). */
  onImageZoom?: (open: boolean) => void;
  children: ReactNode;
}) {
  const t = useTranslations("games.play");
  const { muted, toggle } = useSound();
  const page = useRef<HTMLElement | null>(null);
  useEffect(() => {
    page.current = document.documentElement;
  }, []);
  const fullscreen = useFullscreen(page);
  const topicSlug = useGameStore((state) => state.topic?.slug);
  const exit = exitHref ?? gameExitHref(topicSlug);

  return (
    <ImageZoomProvider onChange={onImageZoom}>
      <div
        data-game={theme ?? (game && GAME_KEYS[game])}
        className={cn(
          "font-game bg-background text-foreground relative flex min-h-dvh flex-col overflow-x-clip font-semibold",
          className,
        )}
      >
        {header}
        {children}
        <div
          className="absolute top-2 right-2 z-20 flex gap-1.5 min-[721px]:top-[18px] min-[721px]:right-[18px] min-[721px]:gap-2.5"
          data-testid="game-tools"
        >
          <button
            type="button"
            onClick={toggle}
            aria-pressed={!muted}
            aria-label={t("sound")}
            data-testid="game-sound"
            className={cn(control, muted && "opacity-45")}
          >
            {muted ? (
              <VolumeX className="size-5" strokeWidth={2.4} aria-hidden />
            ) : (
              <Volume2 className="size-5" strokeWidth={2.4} aria-hidden />
            )}
          </button>
          {fullscreen.supported && (
            <button
              type="button"
              onClick={fullscreen.toggle}
              aria-pressed={fullscreen.active}
              aria-label={fullscreen.active ? t("exitFullscreen") : t("fullscreen")}
              data-testid="game-fullscreen"
              className={control}
            >
              {fullscreen.active ? (
                <Minimize className="size-5" strokeWidth={2.4} aria-hidden />
              ) : (
                <Maximize className="size-5" strokeWidth={2.4} aria-hidden />
              )}
            </button>
          )}
          <Link
            href={exit}
            onClick={leaveFullscreen}
            aria-label={t("exit")}
            className={control}
            data-testid="game-exit"
          >
            <X className="size-5" strokeWidth={2.6} aria-hidden />
          </Link>
        </div>
      </div>
    </ImageZoomProvider>
  );
}

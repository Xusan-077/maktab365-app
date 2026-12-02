"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import { GAME_KEYS, type GameId } from "@/lib/games/config";

const FROM = 3;
/** Har raqam ekranda shuncha turadi. */
export const COUNTDOWN_STEP_MS = 900;

/**
 * O'yin oldidan butun ekran oq fonda 3 · 2 · 1 sanog'i (proyektorda butun sinf ko'rsin).
 * Har raqamda "beep"; tugagach `onDone`. O'yin sahnasi bu paytda hali chizilmagan — klaviatura
 * javoblari va taymerlar sanoq ichida ishlamaydi.
 */
export function GameCountdown({ game, onDone }: { game: GameId; onDone: () => void }) {
  const t = useTranslations("games");
  const { play } = useSound();
  const [count, setCount] = useState(FROM);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    play("beep");
    const timer = setTimeout(() => {
      if (count > 1) setCount(count - 1);
      else done.current();
    }, COUNTDOWN_STEP_MS);
    return () => clearTimeout(timer);
  }, [count, play]);

  const key = GAME_KEYS[game];
  return (
    <div
      data-game={key}
      data-testid="game-countdown"
      className="font-game fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-white text-[var(--game-deep)] select-none"
    >
      <p className="text-xl font-extrabold tracking-[-0.01em] text-[var(--game)] sm:text-2xl">
        {t(`list.${key}.name`)}
      </p>
      <div className="relative flex items-center justify-center">
        {/* Har soniyada torayadigan halqa — qolgan vaqt (bezak). */}
        <span
          key={`ring-${count}`}
          aria-hidden
          style={{ animationDuration: `${COUNTDOWN_STEP_MS}ms` }}
          className="game-countdown-ring absolute size-[min(70vw,70vh)] rounded-full border-[clamp(8px,1.6vmin,16px)] border-[var(--game-ring)]"
        />
        <span
          key={count}
          role="status"
          aria-live="assertive"
          className="game-countdown-digit relative text-[min(52vw,52vh)] leading-none font-extrabold tracking-[-0.06em] tabular-nums"
        >
          {count}
        </span>
      </div>
      <p className="text-lg font-bold text-[var(--game-ink)] opacity-70 sm:text-xl">
        {t("play.countdown")}
      </p>
    </div>
  );
}

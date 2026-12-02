"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
import { cn } from "@/lib/utils/cn";
import { GameCover } from "./GameCover";

/**
 * `/games` tepasidagi o'yin tanlovi: 3 ta rasmli karta. Tanlangan o'yin har mavzu kartasida
 * ajralib turadi va kartani bosish modalni shu o'yin bilan ochadi. Qayta bosish — tanlovni bekor qiladi.
 */
export function GameModePicker({
  value,
  onChange,
}: {
  value: GameId | null;
  onChange: (game: GameId | null) => void;
}) {
  const t = useTranslations("games");

  return (
    <div role="group" aria-label={t("page.modesLabel")}>
      <ul className="grid grid-cols-3 gap-2.5 sm:gap-4" data-testid="game-modes">
        {GAME_IDS.map((game) => {
          const key = GAME_KEYS[game];
          const active = value === game;
          return (
            <li key={game} data-game={key}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onChange(active ? null : game)}
                data-testid={`game-mode-${game}`}
                className={cn(
                  "group bg-surface relative flex h-full w-full flex-col overflow-hidden rounded-[20px] border-[3px] text-left transition-[transform,box-shadow,border-color] duration-200 sm:rounded-[26px]",
                  "focus-visible:ring-game-indigo/50 hover:-translate-y-1 focus-visible:ring-4 focus-visible:outline-none motion-reduce:hover:translate-y-0",
                  active
                    ? "border-[var(--game)] shadow-[0_6px_0_var(--game-deep)]"
                    : "border-transparent shadow-[0_4px_0_var(--game-ring)]",
                )}
              >
                <span className="flex h-[92px] items-center justify-center bg-[var(--game-soft)] px-2 py-2 sm:h-[124px] sm:px-4 sm:py-3">
                  <GameCover game={game} active={active} />
                </span>
                <span className="flex flex-1 flex-col gap-1 px-3 pt-2.5 pb-3 sm:px-5 sm:pt-4 sm:pb-5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-foreground text-[15px] leading-tight font-extrabold sm:text-xl">
                      {t(`list.${key}.name`)}
                    </span>
                    <span className="hidden rounded-full bg-[var(--game-soft)] px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-[var(--game-ink)] sm:inline">
                      {t(`list.${key}.tag`)}
                    </span>
                  </span>
                  <span className="text-muted hidden text-sm leading-[1.45] font-medium sm:block">
                    {t(`list.${key}.short`)}
                  </span>
                </span>
                {active && (
                  <span className="game-anim-pop-in absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-[var(--game)] text-white [animation-duration:.3s] sm:top-3 sm:right-3 sm:size-8">
                    <Check className="size-4" strokeWidth={3} aria-hidden />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

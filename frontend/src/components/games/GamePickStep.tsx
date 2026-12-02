"use client";

import { useRef, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { GAME_IDS, GAME_KEYS, type GameId } from "@/lib/games/config";
import { cn } from "@/lib/utils/cn";
import { GameCover } from "./GameCover";

const NEXT_KEYS: Record<string, 1 | -1> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * Modalning 1-qadami: 3 ta katta o'yin kartasi, har birida o'yin rasmi (hover'da kattalashadi,
 * tanlanganida sakraydi). Strelkalar tanlovni almashtiradi, ikki marta bosish — `onConfirm`.
 */
export function GamePickStep({
  selected,
  onSelect,
  onConfirm,
}: {
  selected: GameId | null;
  onSelect: (game: GameId) => void;
  onConfirm?: () => void;
}) {
  const t = useTranslations("games");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const step = NEXT_KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    // Fokusdagi kartadan (sichqoncha bilan tanlangandan keyin fokus boshqa kartada bo'lishi mumkin).
    const focused = buttons.current.indexOf(event.target as HTMLButtonElement);
    const from = focused >= 0 ? focused : selected ? GAME_IDS.indexOf(selected) : -1;
    const next = (from + step + GAME_IDS.length) % GAME_IDS.length;
    onSelect(GAME_IDS[next]);
    buttons.current[next]?.focus();
  };

  return (
    <ul
      className="mt-7 grid gap-3 sm:grid-cols-3 sm:gap-5"
      data-testid="game-pick"
      onKeyDown={onKeyDown}
    >
      {GAME_IDS.map((game, index) => {
        const key = GAME_KEYS[game];
        const active = selected === game;
        return (
          <li key={game} data-game={key}>
            <button
              ref={(node) => {
                buttons.current[index] = node;
              }}
              type="button"
              aria-pressed={active}
              autoFocus={index === 0 && selected === null}
              onClick={() => onSelect(game)}
              onDoubleClick={() => onConfirm?.()}
              data-testid={`game-option-${game}`}
              className={cn(
                "group bg-surface relative flex h-full w-full items-stretch overflow-hidden rounded-[24px] border-[3px] text-left transition-[transform,box-shadow,border-color] duration-200 select-none sm:flex-col",
                "focus-visible:ring-game-indigo/50 hover:-translate-y-1 focus-visible:ring-4 focus-visible:outline-none active:translate-y-0.5 motion-reduce:hover:translate-y-0",
                active
                  ? "border-[var(--game)] shadow-[0_6px_0_var(--game-deep)]"
                  : "border-border shadow-[0_3px_0_var(--color-border)] hover:border-[var(--game-ring)]",
              )}
            >
              <span
                className={cn(
                  "relative flex w-28 flex-none items-center justify-center overflow-hidden bg-[var(--game-soft)] sm:h-[176px] sm:w-auto",
                )}
              >
                {/* Tanlanganda sahna ortida sekin kengayadigan halqa. */}
                <span
                  aria-hidden
                  className={cn(
                    "absolute size-40 rounded-full border-[10px] border-[var(--game-ring)] opacity-0 transition-[transform,opacity] duration-500 max-sm:hidden",
                    active ? "scale-100 opacity-60" : "scale-50",
                  )}
                />
                <GameCover game={game} active={active} className="relative p-2 sm:p-4" />
              </span>
              <span className="block min-w-0 flex-1 px-4 pt-3.5 pb-4 sm:px-5 sm:pt-[18px] sm:pb-5">
                <span className="flex flex-wrap items-center gap-2 pr-8 sm:pr-0">
                  <span className="text-foreground text-[20px] leading-tight font-extrabold sm:text-[22px]">
                    {t(`list.${key}.name`)}
                  </span>
                  <span className="rounded-full bg-[var(--game-soft)] px-2.5 py-1 text-xs font-bold whitespace-nowrap text-[var(--game-ink)]">
                    {t(`list.${key}.tag`)}
                  </span>
                </span>
                <span className="text-muted mt-1.5 block text-sm leading-[1.45] max-sm:line-clamp-2 sm:mt-2">
                  {t(`list.${key}.description`)}
                </span>
              </span>
              {active && (
                <span className="game-anim-pop-in absolute top-3 right-3 flex size-[34px] items-center justify-center rounded-full bg-[var(--game)] text-white [animation-duration:.3s] sm:top-3.5 sm:right-3.5">
                  <Check className="size-[18px]" strokeWidth={3} aria-hidden />
                  <span className="sr-only">{t("modal.selected")}</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

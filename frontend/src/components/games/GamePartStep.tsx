"use client";

import { useState } from "react";
import { Check, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSound } from "@/hooks/useSound";
import { GAME_KEYS, questionsNeeded, type GameId } from "@/lib/games/config";
import { partRange } from "@/lib/games/parts";
import { cn } from "@/lib/utils/cn";
import { partsKey, useGamePartsStore, usePlayedParts } from "@/stores/game-parts.store";
import { Spinner } from "@/components/ui/Spinner";

const tile =
  "flex flex-col items-center gap-1 rounded-[16px] border-2 px-3 py-4 text-center transition-[transform,box-shadow] active:translate-y-[2px]";
const tileOn =
  "border-[var(--game)] bg-[var(--game-soft)] text-[var(--game-ink)] shadow-[0_4px_0_var(--game-ring)]";
const tileOff = "border-border bg-surface shadow-[0_4px_0_var(--color-border)]";

/**
 * Modalning 3-qadami: jamoalar va savollar soni tanlangach, mavzu savollari to'plamlarga bo'linadi
 * (har to'plamda tanlangan songa mos savollar). O'ynalgan to'plamlar ✓ bilan; boshlanishda
 * birinchi o'ynalmagani tanlangan.
 */
export function GamePartStep({
  game,
  topicSlug,
  questionTotal,
  questionCount,
  partCount,
  pending,
  onStart,
}: {
  game: GameId;
  topicSlug: string;
  questionTotal: number;
  questionCount: number;
  partCount: number;
  pending: boolean;
  onStart: (part: number) => void;
}) {
  const t = useTranslations("games.modal");
  const sound = useSound();
  const needed = questionsNeeded(questionCount, game);
  const playedKey = partsKey(topicSlug, game, needed);
  const played = usePlayedParts(playedKey);
  const clearPlayed = useGamePartsStore((state) => state.clear);
  const numbers = Array.from({ length: partCount }, (_, index) => index + 1);
  const [chosen, setChosen] = useState<number | null>(null);
  const part = chosen ?? numbers.find((number) => !played.includes(number)) ?? 1;

  return (
    <div data-game={GAME_KEYS[game]} data-testid="game-parts" className="mt-7 flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-muted text-[15px]">
          {t("partHint", { total: questionTotal, parts: partCount })}
        </p>
        {played.length > 0 && (
          <button
            type="button"
            onClick={() => clearPlayed(playedKey)}
            data-testid="parts-clear"
            className="text-game-indigo text-[13px] font-semibold underline"
          >
            {t("partsClear")}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {numbers.map((number) => {
          const range = partRange(number, needed, questionTotal);
          const active = part === number;
          const isPlayed = played.includes(number);
          return (
            <button
              key={number}
              type="button"
              aria-pressed={active}
              onClick={() => {
                sound.play("tap");
                setChosen(number);
              }}
              data-testid={`part-${number}`}
              data-played={isPlayed || undefined}
              className={cn(tile, active ? tileOn : tileOff)}
            >
              <span className="text-xl font-extrabold">{t("partOption", { number })}</span>
              <span className="text-sm opacity-80">
                {t("partRange", { from: range.from, to: range.to })}
              </span>
              {isPlayed && (
                <span className="text-game-ok-dark inline-flex items-center gap-1 text-xs">
                  <Check className="size-3.5" strokeWidth={3} aria-hidden />
                  {t("partPlayed")}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          disabled={pending}
          onClick={() => onStart(part)}
          data-testid="game-start"
          className="game-press focus-visible:ring-game-indigo/50 inline-flex h-[58px] items-center justify-center gap-2.5 rounded-[18px] bg-[var(--game)] px-8 text-lg font-extrabold text-white [--press-deep:var(--game-deep)] focus-visible:ring-4 focus-visible:outline-none disabled:opacity-70 max-sm:w-full"
        >
          {pending ? (
            <Spinner className="size-5" />
          ) : (
            <Play className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />
          )}
          {pending ? t("starting") : t("start")}
        </button>
      </div>
    </div>
  );
}

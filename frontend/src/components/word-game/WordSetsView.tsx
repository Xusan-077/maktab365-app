"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Eraser, Play, SpellCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useSound } from "@/hooks/useSound";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils/cn";
import { ROUTES } from "@/lib/utils/routes";
import { wordGameQueries, type WordSet } from "@/lib/word-game/api";
import { WORD_MAX_SETS, type WordLanguage, type WordLevel } from "@/lib/word-game/logic";
import { useWordGameHydrated } from "@/stores/word-game.store";
import { usePlayedSets, useWordSetsStore } from "@/stores/word-sets.store";
import { WordSetModal } from "./WordSetModal";

const button =
  "game-press focus-visible:ring-game-indigo/50 inline-flex min-h-12 items-center justify-center gap-2 rounded-[14px] px-5 text-base font-extrabold focus-visible:ring-4 focus-visible:outline-none disabled:opacity-60";
const primary = cn(button, "bg-[var(--game)] text-white [--press-deep:var(--game-deep)]");

/** Til va darajaning 30 talik to'plamlari: o'ynash, 2 tagacha birlashtirish, o'ynalganlar belgisi. */
export function WordSetsView({ language, level }: { language: WordLanguage; level: WordLevel }) {
  const t = useTranslations("wordGame");
  const { play } = useSound();
  // Saqlangan o'yin sozlamasi tiklangach oyna shu qiymatlar bilan ochiladi.
  const hydrated = useWordGameHydrated();
  const query = useQuery(wordGameQueries.sets(language, level));
  const played = usePlayedSets(language, level);
  const clear = useWordSetsStore((state) => state.clear);
  const [selected, setSelected] = useState<number[]>([]);
  const [opened, setOpened] = useState<WordSet[] | null>(null);

  const sets = query.data ?? [];
  const total = sets.reduce((sum, item) => sum + item.count, 0);
  const done = sets.filter((item) => played.includes(item.number)).length;
  const chosen = sets.filter((item) => selected.includes(item.number));

  const open = (items: WordSet[]) => {
    play("tap");
    setOpened(items);
  };
  const toggle = (number: number) => {
    play("tap");
    setSelected((items) =>
      items.includes(number) ? items.filter((item) => item !== number) : [...items, number],
    );
  };

  return (
    <div
      data-game="words"
      className="font-game text-foreground mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 pt-8 pb-20 font-semibold sm:px-6"
    >
      <Link
        href={`${ROUTES.wordGame}?til=${language}`}
        className="text-muted hover:text-foreground inline-flex w-fit items-center gap-2 text-base font-bold"
      >
        <ArrowLeft className="size-5" aria-hidden />
        {t("sets.back")}
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-[-1px] sm:text-[40px]">
            {level} · {t(`languages.${language}`)}
            {query.data && ` · ${t("setup.wordsCount", { count: total })}`}
          </h1>
          {sets.length > 0 && (
            <p className="text-muted text-lg" data-testid="word-sets-progress">
              {t("sets.progress", { done, total: sets.length })}
            </p>
          )}
        </div>
        {done > 0 && (
          <button
            type="button"
            onClick={() => clear(language, level)}
            data-testid="word-sets-clear"
            className={cn(
              button,
              "border-border bg-surface border-2 [--press-deep:var(--color-border)]",
            )}
          >
            <Eraser className="size-5" aria-hidden />
            {t("sets.clear")}
          </button>
        )}
      </header>

      {query.isPending ? (
        <div
          className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4"
          aria-busy
          data-testid="word-sets-loading"
        >
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-48 rounded-[22px]" />
          ))}
        </div>
      ) : query.isError ? (
        <EmptyState
          icon={SpellCheck}
          className="rounded-[22px]"
          action={
            <button type="button" className={primary} onClick={() => void query.refetch()}>
              {t("sets.retry")}
            </button>
          }
        >
          {t("sets.loadError")}
        </EmptyState>
      ) : sets.length === 0 ? (
        <EmptyState icon={SpellCheck} className="rounded-[22px]">
          {t("sets.empty")}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {sets.map((item) => {
            const isPlayed = played.includes(item.number);
            const isSelected = selected.includes(item.number);
            const name = t("sets.name", { n: item.number });
            return (
              <li
                key={item.number}
                data-testid={`word-set-${item.number}`}
                data-played={isPlayed || undefined}
                className={cn(
                  "flex flex-col gap-2 rounded-[22px] border-2 p-3 sm:p-4",
                  isPlayed ? "border-game-ok-dark bg-game-ok-dark/10" : "border-border bg-surface",
                  isSelected && "ring-4 ring-[var(--game)]",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-extrabold whitespace-nowrap sm:text-2xl">{name}</h2>
                  <label className="-m-2 flex size-11 flex-none items-center justify-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={!isSelected && selected.length >= WORD_MAX_SETS}
                      onChange={() => toggle(item.number)}
                      aria-label={t("sets.select", { name })}
                      className="size-6 accent-[var(--game)] disabled:opacity-40"
                    />
                  </label>
                </div>
                <p className="text-3xl font-extrabold text-[var(--game)] tabular-nums">
                  {item.start}–{item.end}
                </p>
                <p className="text-muted flex flex-wrap items-center gap-x-3 text-base">
                  {t("setup.wordsCount", { count: item.count })}
                  {isPlayed && (
                    <span className="text-game-ok-dark inline-flex items-center gap-1">
                      <Check className="size-5" strokeWidth={3} aria-hidden />
                      {t("sets.played")}
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  disabled={!hydrated}
                  onClick={() => open([item])}
                  className={cn(primary, "mt-auto")}
                >
                  <Play className="size-4" fill="currentColor" strokeWidth={0} aria-hidden />
                  {t("play.start")}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {chosen.length === WORD_MAX_SETS && (
        <div className="sticky bottom-4 z-10 flex justify-center">
          <button
            type="button"
            disabled={!hydrated}
            onClick={() => open(chosen)}
            data-testid="word-sets-combined"
            className={cn(primary, "min-h-14 w-full text-xl shadow-lg sm:w-auto sm:px-10")}
          >
            <Play className="size-5" fill="currentColor" strokeWidth={0} aria-hidden />
            {t("sets.playSelected", { count: chosen.reduce((sum, item) => sum + item.count, 0) })}
          </button>
        </div>
      )}

      {opened && (
        <WordSetModal
          language={language}
          level={level}
          sets={opened}
          onClose={() => setOpened(null)}
        />
      )}
    </div>
  );
}

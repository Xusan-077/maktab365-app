"use client";

import { useEffect } from "react";
import { SpellCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { GameShell } from "@/components/games/GameShell";
import { EmptyState } from "@/components/ui/EmptyState";
import { Link } from "@/lib/i18n/navigation";
import { ROUTES, wordSetsPath } from "@/lib/utils/routes";
import { useWordGameHydrated, useWordGameStore } from "@/stores/word-game.store";
import { markSetsPlayed } from "@/stores/word-sets.store";
import { WordBanner } from "./WordBanner";
import { WordGameResult } from "./WordGameResult";
import { WordRound } from "./WordRound";

/** O'yin ekrani: holat `useWordGameStore` da (sozlama sahifasi boshlaydi), yangilansa tiklanadi. */
export function WordGamePlay() {
  const t = useTranslations("wordGame");
  const hydrated = useWordGameHydrated();
  const settings = useWordGameStore((state) => state.settings);
  const item = useWordGameStore((state) => state.items[state.index]);
  const index = useWordGameStore((state) => state.index);
  const teams = useWordGameStore((state) => state.teams);
  const finished = useWordGameStore((state) => state.finished);

  // To'plam oxirigacha o'ynaldi — ✓ belgisi.
  useEffect(() => {
    if (finished && settings?.sets) {
      void markSetsPlayed(settings.language, settings.levels[0], settings.sets);
    }
  }, [finished, settings]);

  if (!hydrated) return <div className="min-h-dvh" aria-busy />;
  if (!settings || !item) {
    return (
      <div className="font-game flex min-h-dvh items-center justify-center p-4">
        <EmptyState
          icon={SpellCheck}
          className="w-full max-w-md rounded-[1.5rem]"
          action={
            <Link
              href={ROUTES.wordGame}
              className="game-press bg-game-indigo inline-flex h-12 items-center rounded-[14px] px-6 font-bold text-white"
            >
              {t("play.toSetup")}
            </Link>
          }
        >
          {t("play.notReady")}
        </EmptyState>
      </div>
    );
  }

  const turn = index % teams.length;

  return (
    <GameShell
      theme="words"
      exitHref={settings.sets ? wordSetsPath(settings.language, settings.levels[0]) : ROUTES.games}
      header={<WordBanner />}
    >
      <main className="flex flex-1 flex-col items-center px-3 py-5 sm:px-6">
        {finished ? (
          <WordGameResult />
        ) : (
          <WordRound
            key={`${item.id}-${index}`}
            item={item}
            heading={
              <div>
                {teams.length > 1 && (
                  <p className="text-muted text-lg font-bold min-[1101px]:hidden">
                    {t("play.turn", { team: teams[turn].name })}
                  </p>
                )}
                <h1 className="text-3xl font-extrabold sm:text-4xl">
                  {t(`play.instruction.${item.mode === "scramble" ? "scramble" : "choose"}`)}
                </h1>
              </div>
            }
          />
        )}
      </main>
    </GameShell>
  );
}

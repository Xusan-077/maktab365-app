import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { applyAnswer, type TeamResult } from "@/lib/games/scoring";
import type { Puzzle } from "@/lib/word-game/api";
import {
  speedBonus,
  WORD_POINTS,
  WORD_TIMER,
  type WordLanguage,
  type WordLevel,
  type WordRoundMode,
} from "@/lib/word-game/logic";

export const WORD_GAME_STORAGE_KEY = "maktab365-word-game";

export interface WordGameSettings {
  language: WordLanguage;
  levels: WordLevel[];
  mode: WordRoundMode;
  count: 10 | 20 | 30;
  /** Jamoa nomlari: bitta — yakka o'yin. */
  teamNames: string[];
  /** To'plam o'yini: shu darajaning to'plam raqamlari (tasodifiy o'yinda yo'q). */
  sets?: number[];
  /** Har so'zga soniya, 0 — taymersiz (berilmasa `WORD_TIMER`). */
  timer?: number;
  /** Javobdan oldin tarjimani ko'rsatish. */
  translation?: boolean;
}

export type Outcome = "correct" | "wrong" | "timeout";

export interface WordResult {
  outcome: Outcome;
  team: number;
  points: number;
}

interface WordGameState {
  /** Oxirgi sozlama — «Sozlamalarga qaytish» va «Qayta o'ynash» uchun. */
  settings: WordGameSettings | null;
  items: Puzzle[];
  teams: TeamResult[];
  /** Joriy so'z. `results.length > index` — javob berilgan, natija ko'rsatilmoqda. */
  index: number;
  results: WordResult[];
  /** Joriy so'z boshlangan vaqt (ms) — sahifa yangilansa ham taymer davom etadi. */
  wordStartedAt: number;
  finished: boolean;

  start: (settings: WordGameSettings, items: Puzzle[]) => void;
  /** Navbatdagi jamoaning javobi; ikkinchi chaqiruv (taymer + tugma) e'tiborsiz. */
  submit: (outcome: Outcome) => void;
  /** O'qituvchi: xato deb belgilangan javobni to'g'ri deb hisoblash (bonussiz). */
  override: () => void;
  next: () => void;
}

export const useWordGameStore = create<WordGameState>()(
  persist(
    (set, get) => ({
      settings: null,
      items: [],
      teams: [],
      index: 0,
      results: [],
      wordStartedAt: 0,
      finished: false,

      start: (settings, items) =>
        set({
          settings,
          items,
          teams: settings.teamNames.map((name) => ({ name, score: 0, correct: 0, total: 0 })),
          index: 0,
          results: [],
          wordStartedAt: Date.now(),
          finished: false,
        }),
      submit: (outcome) => {
        const { settings, teams, index, results, wordStartedAt, finished } = get();
        if (!settings || finished || results.length > index) return;
        const team = index % teams.length;
        const correct = outcome === "correct";
        const points = correct
          ? WORD_POINTS + speedBonus(Date.now() - wordStartedAt, settings.timer ?? WORD_TIMER)
          : 0;
        set({
          teams: applyAnswer(teams, team, correct, points),
          results: [...results, { outcome, team, points }],
        });
      },
      override: () => {
        const { teams, index, results } = get();
        const result = results[index];
        if (result?.outcome !== "wrong") return;
        set({
          teams: teams.map((item, position) =>
            position === result.team
              ? { ...item, score: item.score + WORD_POINTS, correct: item.correct + 1 }
              : item,
          ),
          results: results.map((item, position) =>
            position === index ? { ...item, outcome: "correct", points: WORD_POINTS } : item,
          ),
        });
      },
      next: () => {
        const { items, index, results } = get();
        if (results.length <= index) return;
        if (index + 1 >= items.length) return set({ finished: true });
        set({ index: index + 1, wordStartedAt: Date.now() });
      },
    }),
    {
      name: WORD_GAME_STORAGE_KEY,
      storage: createJSONStorage(() => sessionStorage),
      skipHydration: true,
    },
  ),
);

/** `sessionStorage` dan tiklanguncha `false` (SSR va birinchi render). */
export function useWordGameHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => useWordGameStore.persist?.hasHydrated() ?? false);
  useEffect(() => {
    if (useWordGameStore.persist.hasHydrated()) return;
    const unsubscribe = useWordGameStore.persist.onFinishHydration(() => setHydrated(true));
    void useWordGameStore.persist.rehydrate();
    return unsubscribe;
  }, []);
  return hydrated;
}

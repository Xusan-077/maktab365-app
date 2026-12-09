import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { WordLanguage, WordLevel } from "@/lib/word-game/logic";

export const WORD_SETS_STORAGE_KEY = "maktab365-word-sets";

const keyOf = (language: WordLanguage, level: WordLevel) => `${language}:${level}`;

interface WordSetsState {
  /** `til:daraja` → o'ynalgan to'plam raqamlari. */
  played: Record<string, number[]>;
  mark: (language: WordLanguage, level: WordLevel, numbers: readonly number[]) => void;
  clear: (language: WordLanguage, level: WordLevel) => void;
}

export const useWordSetsStore = create<WordSetsState>()(
  persist(
    (set) => ({
      played: {},
      mark: (language, level, numbers) =>
        set(({ played }) => {
          const key = keyOf(language, level);
          return {
            played: { ...played, [key]: [...new Set([...(played[key] ?? []), ...numbers])] },
          };
        }),
      clear: (language, level) =>
        set(({ played }) => ({ played: { ...played, [keyOf(language, level)]: [] } })),
    }),
    {
      name: WORD_SETS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

const NONE: number[] = [];

/** Shu til va darajada o'ynalgan to'plamlar (`localStorage` tiklanguncha bo'sh). */
export function usePlayedSets(language: WordLanguage, level: WordLevel): number[] {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    void Promise.resolve(useWordSetsStore.persist.rehydrate()).then(() => setHydrated(true));
  }, []);
  const played = useWordSetsStore((state) => state.played[keyOf(language, level)]);
  return (hydrated && played) || NONE;
}

/** Avval saqlangan belgilar tiklanadi — aks holda ustidan yozilib ketadi. */
export async function markSetsPlayed(
  language: WordLanguage,
  level: WordLevel,
  numbers: readonly number[],
): Promise<void> {
  await useWordSetsStore.persist.rehydrate();
  useWordSetsStore.getState().mark(language, level, numbers);
}

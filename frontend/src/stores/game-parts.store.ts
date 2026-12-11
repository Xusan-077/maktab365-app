import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { GameId } from "@/lib/games/config";

export const GAME_PARTS_STORAGE_KEY = "maktab365-game-parts";

/** To'plamlar (savollar bo'laklari) `needed` ga bog'liq: har xil o'lchamda bo'laklar boshqacha. */
export const partsKey = (topicSlug: string, game: GameId, needed: number) =>
  `${topicSlug}:${game}:${needed}`;

interface GamePartsState {
  /** `mavzu:o'yin:savollar` → o'ynalgan to'plam raqamlari (1 dan). */
  played: Record<string, number[]>;
  mark: (key: string, part: number) => void;
  clear: (key: string) => void;
}

export const useGamePartsStore = create<GamePartsState>()(
  persist(
    (set) => ({
      played: {},
      mark: (key, part) =>
        set(({ played }) => ({
          played: { ...played, [key]: [...new Set([...(played[key] ?? []), part])] },
        })),
      clear: (key) => set(({ played }) => ({ played: { ...played, [key]: [] } })),
    }),
    {
      name: GAME_PARTS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

const NONE: number[] = [];

/** Shu mavzu va o'yinda o'ynalgan to'plamlar (`localStorage` tiklanguncha bo'sh). */
export function usePlayedParts(key: string): number[] {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    void Promise.resolve(useGamePartsStore.persist.rehydrate()).then(() => setHydrated(true));
  }, []);
  const played = useGamePartsStore((state) => state.played[key]);
  return (hydrated && played) || NONE;
}

/** Avval saqlangan belgilar tiklanadi — aks holda ustidan yozilib ketadi. */
export async function markPartPlayed(key: string, part: number): Promise<void> {
  await useGamePartsStore.persist.rehydrate();
  useGamePartsStore.getState().mark(key, part);
}

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { PREFERENCES_STORAGE_KEY, PREFERENCES_VERSION } from "@/lib/utils/preferences";
import type { TextSize, Theme } from "@/types/preferences";

interface PreferencesState {
  theme: Theme;
  textSize: TextSize;
  setTheme: (theme: Theme) => void;
  setTextSize: (textSize: TextSize) => void;
}

/**
 * Standart mavzu — yorug' (`light`). skipHydration: SSR bilan mos kelishi uchun store
 * PreferencesProvider ichida qo'lda rehydrate qilinadi. v0 da standart `system` edi — o'sha saqlangan
 * qiymat `light` ga ko'chiriladi (`PREFERENCES_INIT_SCRIPT` ham shunday qiladi).
 */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "light",
      textSize: "m",
      setTheme: (theme) => set({ theme }),
      setTextSize: (textSize) => set({ textSize }),
    }),
    {
      name: PREFERENCES_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      version: PREFERENCES_VERSION,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<PreferencesState>;
        return version < 1 && state.theme === "system" ? { ...state, theme: "light" } : state;
      },
      partialize: (state) => ({ theme: state.theme, textSize: state.textSize }),
      skipHydration: true,
    },
  ),
);

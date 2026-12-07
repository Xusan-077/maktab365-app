"use client";

import { createContext, useContext } from "react";
import type { DeckTheme } from "@/presentation-templates/types";

const DeckThemeContext = createContext<DeckTheme | null>(null);

export const DeckThemeProvider = DeckThemeContext.Provider;

export function useDeckTheme(): DeckTheme {
  const theme = useContext(DeckThemeContext);
  if (!theme) throw new Error("useDeckTheme: DeckStage ichida ishlatiladi");
  return theme;
}

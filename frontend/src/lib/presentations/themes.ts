/**
 * Prezentatsiya temalari. Ro'yxat backend `apps/presentations/themes.py` `THEMES` bilan bir xil.
 * Ranglar va shriftlar `components/presentations/deck.css` da (`.deck[data-deck-theme="<id>"]`).
 * Yangi fan uchun: backend'ga kalit, shu ro'yxatga yozuv va `deck.css` ga bitta blok.
 */

import type { PresentationTheme } from "./types";

export const DECK_THEMES = [
  "math",
  "bio",
  "tarix",
  "geo",
  "default",
] as const satisfies readonly PresentationTheme[];

/** Noma'lum qiymat — `default`. */
export function deckTheme(value: string | null | undefined): PresentationTheme {
  return (DECK_THEMES as readonly string[]).includes(value ?? "")
    ? (value as PresentationTheme)
    : "default";
}

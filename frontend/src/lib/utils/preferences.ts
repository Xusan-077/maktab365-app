import type { ResolvedTheme, TextSize, Theme } from "@/types/preferences";

export const PREFERENCES_STORAGE_KEY = "maktab365-prefs";
/** Saqlangan sozlamalar versiyasi: 1 — standart mavzu `light` bo'ldi (v0 dagi `system` → `light`). */
export const PREFERENCES_VERSION = 1;
export const THEMES: readonly Theme[] = ["system", "light", "dark"];
export const TEXT_SIZES: readonly TextSize[] = ["s", "m", "l"];

export function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Tema almashganda fon ranglari shuncha vaqt silliq o'tadi (`html[data-theme-switching]`, `globals.css`). */
export const THEME_SWITCH_MS = 600;
let switchTimer: ReturnType<typeof setTimeout> | undefined;

export function applyPreferences(theme: Theme, textSize: TextSize) {
  const root = document.documentElement;
  const next = resolveTheme(theme);
  // Faqat haqiqiy almashuvda (birinchi yuklanishda emas) — fon animatsiyasi.
  if (root.dataset.theme && root.dataset.theme !== next) {
    root.dataset.themeSwitching = "";
    clearTimeout(switchTimer);
    switchTimer = setTimeout(() => delete root.dataset.themeSwitching, THEME_SWITCH_MS);
  }
  root.dataset.theme = next;
  root.dataset.themePref = theme;
  root.dataset.textSize = textSize;
}

/**
 * <head> ichida birinchi paintdan oldin ishlaydigan inline skript (flash bo'lmasligi uchun).
 * Zustand persist saqlagan `{ state: { theme, textSize }, version }` ni o'qiydi. Standart — `light`;
 * eski (v0) yozuvdagi `system` ham `light` (store `migrate` bilan bir xil).
 */
export const PREFERENCES_INIT_SCRIPT = `(function(){var s={},v=0;try{var o=JSON.parse(localStorage.getItem(${JSON.stringify(
  PREFERENCES_STORAGE_KEY,
)})||"{}");s=o.state||{};v=o.version||0}catch(e){}var p=s.theme==="dark"||(s.theme==="system"&&v>=${PREFERENCES_VERSION})?s.theme:"light";var z=s.textSize==="s"||s.textSize==="l"?s.textSize:"m";var d=p==="dark"||(p==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.dataset.theme=d?"dark":"light";r.dataset.themePref=p;r.dataset.textSize=z;})();`;

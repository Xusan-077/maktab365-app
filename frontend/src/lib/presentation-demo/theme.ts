/**
 * Taqdimot temalari — yagona manba. Har tema: ranglar (light + dark, fon dekori tokenlari ham),
 * shriftlar va burchak radiuslari. Komponentlar faqat `var(--pd-*)` ishlatadi; qiymatlar `themeStyle()` bilan
 * ildiz elementga yoziladi. Light/dark — CSS `light-dark()`: sayt `<html>` ga `color-scheme` qo'yadi
 * (`globals.css`), shuning uchun alohida dark CSS qoidasi kerak emas va birinchi paintda to'g'ri.
 * Dizayn tekis: gradient va soya yo'q (faqat ingichka chegara).
 */

import type { CSSProperties } from "react";
import type { PresentationTheme } from "@/lib/presentations/types";

export const DEMO_THEMES = ["math", "bio", "history", "geo"] as const;
export type DemoThemeId = (typeof DEMO_THEMES)[number];

/** Backend tema kaliti (`math|bio|tarix|geo|default`) → ko'rgich temasi. */
export function viewerTheme(theme: PresentationTheme | undefined): DemoThemeId {
  if (theme === "bio" || theme === "geo") return theme;
  return theme === "tarix" ? "history" : "math";
}

export function isDemoTheme(value: unknown): value is DemoThemeId {
  return typeof value === "string" && (DEMO_THEMES as readonly string[]).includes(value);
}

/** Rang tokenlari (CSS: `--pd-<kalit>`). */
export const PALETTE_KEYS = [
  // Ko'rgich qobig'i (sahna atrofi, boshqaruv paneli) — barcha temalarda neytral.
  "frame",
  "frame-ink",
  "frame-muted",
  "frame-line",
  // Sahna foni: to'yingan asosiy rang, ikkinchi ton, uchinchi (och) ton va urg'u — fon shakllari shulardan.
  "bg",
  "bg-2",
  "bg-3",
  "pop",
  "on-pop", // urg'u rangi ustidagi matn
  "on-bg", // fondagi matn (faqat yirik sarlavhalar)
  // Kartalar: kontent shu yerda, matn to'q.
  "surface",
  "surface-2",
  "ink",
  "muted",
  "line",
  "accent", // karta ichidagi urg'u (oq kartada AA)
  "on-accent",
  "accent-soft",
  "highlight", // eslatma chizig'i, ogohlantirish
  "good",
  "good-soft",
  "bad",
  "bad-soft",
] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];
export type Palette = Record<PaletteKey, string>;

export interface DemoTheme {
  id: DemoThemeId;
  fonts: { heading: string; body: string };
  /** Sahna pikselida (1920×1080). */
  radius: { card: number; control: number };
  light: Palette;
  dark: Palette;
}

const BODY_FONT = "var(--font-onest), ui-sans-serif, system-ui, sans-serif";

/** Temaga bog'liq bo'lmagan qism: qobiq, holat ranglari, dark rejimdagi to'q kulrang kartalar. */
const COMMON_LIGHT = {
  frame: "#eceef3",
  "frame-ink": "#1b1f2a",
  "frame-muted": "#555b6b",
  "frame-line": "#d3d7e0",
  "on-bg": "#ffffff",
  surface: "#ffffff",
  "on-accent": "#ffffff",
  highlight: "#b45309",
  good: "#15803d",
  "good-soft": "#dcf3e4",
  bad: "#b42318",
  "bad-soft": "#fde8e6",
} as const;
const COMMON_DARK = {
  frame: "#0c0e13",
  "frame-ink": "#eef0f4",
  "frame-muted": "#a0a6b4",
  "frame-line": "#2a2e38",
  "on-bg": "#ffffff",
  surface: "#1c1f26",
  "surface-2": "#252932",
  ink: "#eef0f4",
  muted: "#a9afbd",
  line: "#343944",
  "on-accent": "#0f1117",
  highlight: "#f5b454",
  good: "#4ade80",
  "good-soft": "#12341f",
  bad: "#f87171",
  "bad-soft": "#3b1717",
} as const;

/**
 * Tarix kollaj foni ranglari (`backgrounds/CollageBg`, namuna `docs/reference/Tarix_kollaj_shablon.html`):
 * fon, kraft, siyoh, qizil urg'u (yorliq, yillar), skotch va qog'oz turlari.
 */
export const HISTORY_COLLAGE = {
  paper: "#efeae6",
  kraft: "#b48a5c",
  ink: "#1c1a17",
  accent: "#b3261e",
  tape: "#e8d6a6",
  black: "#191919",
  white: "#f6f2ec",
  news: "#e4ddd0",
  polaroid: "#faf7f2",
} as const;

/** Tarix temasi palitrasi: qog'oz fon, siyoh matn, kartalar — oq qog'oz, urg'u — qizil. */
const HISTORY_PAPER: Palette = {
  ...COMMON_LIGHT,
  bg: HISTORY_COLLAGE.paper,
  "bg-2": HISTORY_COLLAGE.news,
  "bg-3": HISTORY_COLLAGE.white,
  pop: HISTORY_COLLAGE.accent,
  "on-pop": "#ffffff",
  "on-bg": HISTORY_COLLAGE.ink,
  surface: HISTORY_COLLAGE.polaroid,
  "surface-2": "#f1ebe2",
  ink: HISTORY_COLLAGE.ink,
  muted: "#4a443c",
  line: "#e2d9cc",
  accent: HISTORY_COLLAGE.accent,
  "accent-soft": "#f6e3df",
};

/*
 * Kontrast (WCAG AA): oq matn fonda — math 6.7, history 5.2 (oddiy matn); bio 3.4, geo 3.7 —
 * shuning uchun fonga faqat yirik qalin sarlavhalar (≥ 56 sahna px) qo'yiladi, qolgan matn kartada.
 * Karta ichidagi `accent` oq fonda ≥ 5:1. Dark rejimda fon bir pog'ona to'q (light'ning ikkinchi toni).
 */
export const THEMES: Record<DemoThemeId, DemoTheme> = {
  math: {
    id: "math",
    fonts: {
      heading: "var(--font-jakarta), ui-sans-serif, system-ui, sans-serif",
      body: BODY_FONT,
    },
    radius: { card: 24, control: 16 },
    light: {
      ...COMMON_LIGHT,
      bg: "#2747e8",
      "bg-2": "#1b33b8",
      "bg-3": "#4a68f2",
      pop: "#ffc83d",
      "on-pop": "#1a1606",
      "surface-2": "#f3f5ff",
      ink: "#141a3a",
      muted: "#4e5578",
      line: "#dce1f5",
      accent: "#2747e8",
      "accent-soft": "#e8ecff",
    },
    dark: {
      ...COMMON_DARK,
      bg: "#1b33b8",
      "bg-2": "#12247f",
      "bg-3": "#2a45cc",
      pop: "#ffc83d",
      "on-pop": "#1a1606",
      accent: "#9fb0ff",
      "accent-soft": "#263063",
    },
  },
  bio: {
    id: "bio",
    fonts: { heading: "var(--font-nunito), ui-sans-serif, system-ui, sans-serif", body: BODY_FONT },
    radius: { card: 36, control: 999 },
    light: {
      ...COMMON_LIGHT,
      bg: "#0e9f5b",
      "bg-2": "#0a7a45",
      "bg-3": "#25b571",
      pop: "#ffd23f",
      "on-pop": "#1d1a05",
      "surface-2": "#f2faf5",
      ink: "#0f2a1c",
      muted: "#4a6356",
      line: "#d6e9dd",
      accent: "#0a7a45",
      "accent-soft": "#e3f5ea",
    },
    dark: {
      ...COMMON_DARK,
      bg: "#0a7a45",
      "bg-2": "#075a33",
      "bg-3": "#0e8c50",
      pop: "#ffd23f",
      "on-pop": "#1d1a05",
      accent: "#5fd39a",
      "accent-soft": "#1d3a2b",
    },
  },
  history: {
    id: "history",
    fonts: {
      heading: "var(--font-bebas), Impact, 'Arial Narrow', sans-serif",
      body: "var(--font-david-libre), Georgia, 'Times New Roman', serif",
    },
    radius: { card: 2, control: 0 },
    light: HISTORY_PAPER,
    // Kollaj doim qog'oz (yorug'): dark'da faqat qobiq to'q, fon bir pog'ona xira.
    dark: {
      ...HISTORY_PAPER,
      frame: COMMON_DARK.frame,
      "frame-ink": COMMON_DARK["frame-ink"],
      "frame-muted": COMMON_DARK["frame-muted"],
      "frame-line": COMMON_DARK["frame-line"],
      bg: "#e2dbd3",
    },
  },
  geo: {
    id: "geo",
    fonts: {
      heading: "var(--font-manrope), ui-sans-serif, system-ui, sans-serif",
      body: BODY_FONT,
    },
    radius: { card: 20, control: 14 },
    light: {
      ...COMMON_LIGHT,
      bg: "#0891b2",
      "bg-2": "#0b6e8a",
      "bg-3": "#22a8c8",
      pop: "#ff8a3d",
      "on-pop": "#2a1204",
      "surface-2": "#f1fafc",
      ink: "#0b2a35",
      muted: "#47636e",
      line: "#d3e8ee",
      accent: "#0b6e8a",
      "accent-soft": "#e0f3f8",
    },
    dark: {
      ...COMMON_DARK,
      bg: "#0b6e8a",
      "bg-2": "#08536a",
      "bg-3": "#0d7e9c",
      pop: "#ff8a3d",
      "on-pop": "#2a1204",
      accent: "#5cc8e6",
      "accent-soft": "#17384a",
    },
  },
};

export function getTheme(id: DemoThemeId): DemoTheme {
  return THEMES[id];
}

/** Ildiz elementga qo'yiladigan CSS o'zgaruvchilari. */
export function themeStyle(theme: DemoTheme): CSSProperties {
  const vars: Record<string, string> = {
    "--pd-font-heading": theme.fonts.heading,
    "--pd-font-body": theme.fonts.body,
    "--pd-radius-card": `${theme.radius.card}px`,
    "--pd-radius-control": `${theme.radius.control}px`,
  };
  for (const key of PALETTE_KEYS) {
    vars[`--pd-${key}`] = `light-dark(${theme.light[key]}, ${theme.dark[key]})`;
  }
  return vars as CSSProperties;
}

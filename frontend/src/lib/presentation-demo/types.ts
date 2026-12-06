/**
 * Taqdimot JSON formati: `{ topicId, theme, slides: [{ layout, source, ...maydonlar }] }`.
 * Matn maydonlari «rich» satr: `**qalin**`, `*kursiv*`, `$LaTeX$` (`components/presentations/RichText`).
 * `source` — slayd mazmuni olingan darslik bo'limi va beti (viewer ko'rsatmaydi; tekshiruv uchun).
 */

import type { DemoThemeId } from "./theme";

export const LAYOUTS = [
  "title",
  "definition",
  "formula",
  "example",
  "image-text",
  "cards",
  "end",
] as const;
export type LayoutId = (typeof LAYOUTS)[number];

export interface SlideBase {
  /** Darslik manbasi: «Algebra 9, 1-§, 5-bet». Ko'rsatilmaydi. */
  source?: string;
}

export interface TitleSlide extends SlideBase {
  layout: "title";
  /** Kichik ustki yozuv: «Algebra · 9-sinf». */
  kicker?: string;
  title: string;
  subtitle?: string;
}

export interface DefinitionSlide extends SlideBase {
  layout: "definition";
  heading: string;
  term: string;
  text: string;
  note?: string;
}

export interface FormulaSlide extends SlideBase {
  layout: "formula";
  heading: string;
  /** Asosiy formula — LaTeX (dollar belgilarisiz). */
  latex: string;
  caption?: string;
  /** «Bu yerda:» ro'yxati: belgi (LaTeX) va izohi. */
  legend?: { symbol: string; text: string }[];
}

export interface ExampleSlide extends SlideBase {
  layout: "example";
  heading: string;
  problem: string;
  steps: string[];
  answer: string;
}

export interface ImageTextSlide extends SlideBase {
  layout: "image-text";
  heading: string;
  text: string;
  bullets?: string[];
  /**
   * Bitta rasm o'rni: darslik rasmi (`src`) yoki kodda chizilgan diagramma (`diagram` — registry kaliti,
   * `labels` — diagrammadagi yozuvlar). Ikkalasi ham bo'lmasa yoki rasm yuklanmasa — placeholder.
   * `fit: "contain"` — rasm kesilmasin (xarita, sxema); standart — ramkani to'ldiradi (`cover`).
   */
  image: {
    src?: string;
    diagram?: string;
    labels?: Record<string, string>;
    alt: string;
    fit?: "cover" | "contain";
  };
  imageSide?: "left" | "right";
}

/** Bitta karta: sarlavha va matn; `tag` — ustki kichik belgi (yil, raqam, qisqa yorliq). */
export interface SlideCard {
  title: string;
  text: string;
  tag?: string;
}

/** Sarlavha va 2–6 ta karta (to'r bo'lib joylashadi). Animatsiya va test yo'q — oddiy matn kartalari. */
export interface CardsSlide extends SlideBase {
  layout: "cards";
  heading: string;
  /** Sarlavha ostidagi qisqa kirish matni. */
  intro?: string;
  cards: SlideCard[];
}

export interface EndSlide extends SlideBase {
  layout: "end";
  title: string;
  summary: string[];
  next?: string;
}

export type KnownSlide =
  | TitleSlide
  | DefinitionSlide
  | FormulaSlide
  | ExampleSlide
  | ImageTextSlide
  | CardsSlide
  | EndSlide;

export type SlideOf<L extends LayoutId> = Extract<KnownSlide, { layout: L }>;

/** Tekshirilgan slayd: ma'lum va to'g'ri, noma'lum layout yoki maydonlari buzilgan. */
export type SlideEntry =
  | { status: "ok"; slide: KnownSlide }
  | { status: "unknown"; layout: string }
  | { status: "invalid"; layout: LayoutId; problems: string[] };

export interface Deck {
  topicId: string;
  theme: DemoThemeId;
  /** Ko'rsatish uchun sarlavha (bo'lmasa — birinchi `title` slaydi). */
  title: string;
  slides: SlideEntry[];
}

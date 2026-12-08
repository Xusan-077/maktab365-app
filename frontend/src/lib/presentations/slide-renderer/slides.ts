/**
 * Slayd JSON'i (backend `deck/kinds/*.py` sxemasi — o'zgarmaydi; tekshiruv serverda). Renderer
 * `SUPPORTED_TYPES` ni chizadi, qolganlari uchun «hali yo'q» belgisi (type'lar guruhlab qo'shiladi).
 */

import type { SlideBackground } from "./theme";

export interface TitleSlide {
  type: "title";
  title: string;
  subtitle?: string | null;
}

export interface PlanSlide {
  type: "plan";
  title?: string | null;
  items: string[];
}

export interface Cards4Slide {
  type: "cards_4";
  title: string;
  items: { title: string; text: string }[];
}

export interface TimelineSlide {
  type: "timeline";
  title: string;
  events: { date: string; title?: string | null; text: string }[];
}

export interface SummarySlide {
  type: "summary";
  title?: string | null;
  items: string[];
}

/** Raqamli kartalar: `cards_4` (1–4), `cards_2x2` (doim 2 ustun), `cards_3` (bir qatorda). */
export interface CardsSlide {
  type: "cards_2x2" | "cards_3";
  title: string;
  items: { title: string; text: string }[];
}

/** Raqamlar (eski `facts`): katta qiymat va nomi. */
export interface FactsSlide {
  type: "facts";
  title: string;
  stats: { value: string; label: string }[];
}

export interface DidYouKnowSlide {
  type: "did_you_know";
  title?: string | null;
  text: string;
  source?: string | null;
}

export interface PointsSlide {
  type: "points";
  title: string;
  items: string[];
}

export interface KeyTakeawaySlide {
  type: "key_takeaway";
  title?: string | null;
  text: string;
}

export interface VocabularySlide {
  type: "vocabulary";
  title?: string | null;
  words: { word: string; translation: string; example?: string | null }[];
}

export interface DiscussionSlide {
  type: "discussion";
  title?: string | null;
  question: string;
  prompts: string[];
}

export type SupportedSlide =
  | TitleSlide
  | PlanSlide
  | Cards4Slide
  | TimelineSlide
  | SummarySlide
  | CardsSlide
  | FactsSlide
  | DidYouKnowSlide
  | PointsSlide
  | KeyTakeawaySlide
  | VocabularySlide
  | DiscussionSlide;
export type SupportedType = SupportedSlide["type"];

/** Ixtiyoriy slayd (JSON'dan): kamida `type`. */
export interface AnySlide {
  type: string;
  [key: string]: unknown;
}

export const SUPPORTED_TYPES: readonly SupportedType[] = [
  "title",
  "plan",
  "cards_4",
  "timeline",
  "summary",
  "cards_2x2",
  "cards_3",
  "facts",
  "did_you_know",
  "points",
  "key_takeaway",
  "vocabulary",
  "discussion",
];

export function isSupported(slide: AnySlide): boolean {
  return (SUPPORTED_TYPES as readonly string[]).includes(slide.type);
}

const str = (value: unknown): string =>
  typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

/**
 * JSON'dagi slayd → renderer tipi (maydonlar xavfsiz o'qiladi: noto'g'ri turdagi qiymat bo'sh
 * bo'lib chiziladi, renderer yiqilmaydi). Qo'llab-quvvatlanmagan type — `null`. Sxema tekshiruvi
 * serverda (`slide-types/`, `validate/`).
 */
export function toSupported(slide: AnySlide): SupportedSlide | null {
  switch (slide.type) {
    case "title":
      return { type: "title", title: str(slide.title), subtitle: str(slide.subtitle) || null };
    case "plan":
    case "summary":
      return {
        type: slide.type,
        title: str(slide.title) || null,
        items: list(slide.items).map(str),
      };
    case "cards_4":
      return {
        type: "cards_4",
        title: str(slide.title),
        items: list(slide.items).map((item) => ({
          title: str(obj(item).title),
          text: str(obj(item).text),
        })),
      };
    case "timeline":
      return {
        type: "timeline",
        title: str(slide.title),
        events: list(slide.events).map((event) => ({
          date: str(obj(event).date),
          title: str(obj(event).title) || null,
          text: str(obj(event).text),
        })),
      };
    case "cards_2x2":
    case "cards_3":
      return {
        type: slide.type,
        title: str(slide.title),
        items: list(slide.items).map((item) => ({
          title: str(obj(item).title),
          text: str(obj(item).text),
        })),
      };
    case "facts":
      return {
        type: "facts",
        title: str(slide.title),
        stats: list(slide.stats).map((stat) => ({
          value: str(obj(stat).value),
          label: str(obj(stat).label),
        })),
      };
    case "did_you_know":
      return {
        type: "did_you_know",
        title: str(slide.title) || null,
        text: str(slide.text),
        source: str(slide.source) || null,
      };
    case "points":
      return { type: "points", title: str(slide.title), items: list(slide.items).map(str) };
    case "key_takeaway":
      return { type: "key_takeaway", title: str(slide.title) || null, text: str(slide.text) };
    case "vocabulary":
      return {
        type: "vocabulary",
        title: str(slide.title) || null,
        words: list(slide.words).map((word) => ({
          word: str(obj(word).word),
          translation: str(obj(word).translation),
          example: str(obj(word).example) || null,
        })),
      };
    case "discussion":
      return {
        type: "discussion",
        title: str(slide.title) || null,
        question: str(slide.question),
        prompts: list(slide.prompts).map(str),
      };
    default:
      return null;
  }
}

/** Fon turi: faqat titul slayd titul fonida (backend registry `background`). */
export const backgroundOf = (slide: AnySlide): SlideBackground =>
  slide.type === "title" ? "title" : "content";

/** Slayd ichidagi standart sarlavhalar — slayd mazmuni (har doim o'zbekcha, backend
 * `DEFAULT_TITLE` bilan bir xil), UI matni emas. */
export const DEFAULT_TITLES = {
  plan: "Dars rejasi",
  summary: "Xulosa",
  did_you_know: "Bilasizmi?",
  key_takeaway: "Asosiy fikr",
  vocabulary: "Yangi so'zlar",
  discussion: "Muhokama",
} as const;

/** Slayd ichidagi so'zlar (backend bilan bir xil). */
export const SLIDE_WORDS = { source: "Manba" } as const;

export type ParsedDeck =
  { ok: true; slides: AnySlide[] } | { ok: false; error: "parse" | "shape"; message?: string };

const isSlide = (value: unknown): value is AnySlide =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  typeof (value as { type?: unknown }).type === "string";

/** Matn → slaydlar: `{slides: [...]}` (taqdimot JSON'i) yoki to'g'ridan-to'g'ri ro'yxat. */
export function parseDeck(text: string): ParsedDeck {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { ok: false, error: "parse", message: (error as Error).message };
  }
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? (raw as { slides?: unknown }).slides
      : undefined;
  if (!Array.isArray(list) || !list.every(isSlide)) return { ok: false, error: "shape" };
  return { ok: true, slides: list };
}

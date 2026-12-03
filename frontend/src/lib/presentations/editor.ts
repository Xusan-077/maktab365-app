/**
 * Admin muharriri: sof mantiq (slayd shablonlari, id, yo'l bo'yicha yangilash, eksport formati).
 * Tekshiruv yagona manbada — backend (`rules.validate_slides`); bu yerda faqat tuzilma.
 */

import type { components } from "@/lib/api/schema";
import { DECK_THEMES } from "./themes";
import {
  INTERACTIVE_SLIDE_TYPES,
  type PresentationTheme,
  type Slide,
  type SlideType,
} from "./types";

export type PresentationAdmin = components["schemas"]["PresentationAdmin"];
export type DeckExport = components["schemas"]["DeckExport"];
export type DeckImportPreview = components["schemas"]["DeckImportPreview"];

/** Backend `services.EXPORT_FORMAT` / `EXPORT_VERSION` bilan bir xil. */
export const DECK_FORMAT = "darslik365.presentation";
export const DECK_VERSION = 1;

/** Namuna to'plamlari (`GET admin/presentations/samples/{subject}/`). */
export const SAMPLE_SUBJECTS = ["math", "bio", "tarix", "geo"] as const;
export type SampleSubject = (typeof SAMPLE_SUBJECTS)[number];

/** Muharrirdagi tartib: oddiy turlar, so'ng interaktivlar. */
export const SLIDE_TYPES: readonly SlideType[] = [
  "title",
  "bullets",
  "glossary",
  "steps",
  "image",
  "compare",
  "quiz",
  "recap",
  "goodbye",
  "graph",
  "formulaLab",
  "hotspots",
  "timeline",
  "flipcards",
  "match",
];

export const isInteractive = (type: SlideType) => INTERACTIVE_SLIDE_TYPES.has(type);

const SLIDE_ID = /^[a-z0-9][a-z0-9-]{0,31}$/;

/** Turdan yangi, to'plamda band bo'lmagan id: `quiz`, `quiz-2`… (backend qolipi `^[a-z0-9][a-z0-9-]{0,31}$`). */
export function uniqueSlideId(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const stem =
    base
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28) || "slayd";
  if (!used.has(stem) && SLIDE_ID.test(stem)) return stem;
  for (let n = 2; ; n += 1) {
    const candidate = `${stem}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

const blank = (count: number) => Array.from({ length: count }, () => "");

/**
 * Yangi slayd: ro'yxatlar backend'dagi eng kam songa to'ldirilgan, matnlar bo'sh
 * (muharrir ularni to'ldirishni so'raydi; bo'shlari saqlashda `required` bo'ladi).
 */
export function newSlide(type: SlideType, taken: Iterable<string>): Slide {
  const id = uniqueSlideId(type === "formulaLab" ? "formula" : type, taken);
  switch (type) {
    case "title":
      return { id, type, title: "", intro: "", goals: blank(2) };
    case "bullets":
      return { id, type, heading: "", items: blank(3) };
    case "glossary":
      return {
        id,
        type,
        heading: "",
        items: [0, 1].map(() => ({ symbol: "", name: "", rule: "" })),
      };
    case "steps":
      return {
        id,
        type,
        heading: "",
        steps: [0, 1].map((index) => ({ title: "", body: "", final: index === 1 })),
      };
    case "quiz":
      return {
        id,
        type,
        heading: "",
        questions: [0, 1, 2].map(() => ({
          question: "",
          options: blank(4),
          answer: 0,
          explanation: "",
        })),
      };
    case "recap":
      return {
        id,
        type,
        heading: "",
        cards: [0, 1, 2].map(() => ({ big: "", title: "", text: "" })),
      };
    case "goodbye":
      return { id, type, summary: blank(3), farewell: "" };
    case "image":
      return { id, type, heading: "", image_url: "", alt: "" };
    case "compare":
      return {
        id,
        type,
        heading: "",
        left_title: "",
        right_title: "",
        rows: [0, 1].map(() => ({ left: "", right: "" })),
      };
    case "graph":
      return {
        id,
        type,
        heading: "",
        params: [{ key: "a", label: "a", unit: "", min: -5, max: 5, step: 0.5, value: 1 }],
        expr: "a*x^2",
        x_range: [-6, 6],
        y_range: [-6, 10],
        show_roots: true,
        show_vertex: false,
      };
    case "formulaLab":
      return {
        id,
        type,
        heading: "",
        formula_latex: "",
        inputs: [{ key: "a", label: "a", unit: "", min: 0, max: 10, step: 1, value: 1 }],
        expr: "a",
        result: { label: "", unit: "", decimals: 2 },
      };
    case "hotspots":
      return {
        id,
        type,
        heading: "",
        image_url: "",
        alt: "",
        regions: ["a", "b"].map((key, index) => ({
          id: key,
          label: "",
          text: "",
          area: { shape: "circle" as const, cx: 30 + index * 40, cy: 50, r: 10 },
        })),
      };
    case "timeline":
      return {
        id,
        type,
        heading: "",
        events: [0, 1, 2].map(() => ({ year: "", title: "", text: "" })),
      };
    case "flipcards":
      return { id, type, heading: "", cards: [0, 1].map(() => ({ front: "", back: "" })) };
    case "match":
      return {
        id,
        type,
        heading: "",
        pairs: [0, 1, 2].map(() => ({ term: "", definition: "" })),
      };
    default: {
      const unknown: never = type;
      throw new Error(`Unknown slide type: ${String(unknown)}`);
    }
  }
}

/** Ro'yxatdagi qisqa nom: sarlavha/xayrlashuv matni yoki bo'sh. */
export function slideTitle(slide: Slide): string {
  switch (slide.type) {
    case "title":
      return slide.title;
    case "goodbye":
      return slide.farewell;
    default:
      return slide.heading;
  }
}

export type PathKey = string | number;
export type Path = readonly PathKey[];

export function getIn(value: unknown, path: Path): unknown {
  let current = value;
  for (const key of path) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<PathKey, unknown>)[key];
  }
  return current;
}

/**
 * O'zgarmas yangilash: `path` bo'yicha `next` qo'yiladi. `undefined` — kalit olib tashlanadi
 * (ixtiyoriy maydon bo'shatilganda: backend bo'sh satrni `required` deb rad etadi).
 */
export function setIn<T>(value: T, path: Path, next: unknown): T {
  if (path.length === 0) return next as T;
  const [key, ...rest] = path;
  const source = (value ?? (typeof key === "number" ? [] : {})) as Record<PathKey, unknown>;
  const child = setIn(source[key], rest, next);
  if (Array.isArray(source)) {
    const copy = [...source];
    copy[key as number] = child;
    return copy as T;
  }
  const copy: Record<PathKey, unknown> = { ...source };
  if (child === undefined) delete copy[key];
  else copy[key] = child;
  return copy as T;
}

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length || from === to) return [...items];
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item!);
  return copy;
}

export function removeItem<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, position) => position !== index);
}

/** Slayd nusxasi yangi id bilan (o'quvchi jarayoni id bo'yicha — takror id taqiqlangan). */
export function duplicateSlide(slide: Slide, taken: Iterable<string>): Slide {
  return { ...structuredClone(slide), id: uniqueSlideId(slide.id, taken) };
}

export interface DeckDraft {
  title: string;
  subject: PresentationTheme;
  /** Bo'sh — fan temasi. */
  theme_override: PresentationTheme | "";
  slides: Slide[];
}

export function draftFrom(presentation: PresentationAdmin): DeckDraft {
  const override = presentation.theme_override;
  return {
    title: presentation.title,
    subject: presentation.subject,
    theme_override: (DECK_THEMES as readonly string[]).includes(override)
      ? (override as PresentationTheme)
      : "",
    slides: structuredClone(presentation.slides),
  };
}

export const sameDraft = (a: DeckDraft, b: DeckDraft) => JSON.stringify(a) === JSON.stringify(b);

/** O'zgargan guruhlar soni (SaveBar): sozlamalar va har o'zgargan slayd. */
export function countChanges(saved: DeckDraft, draft: DeckDraft): number {
  let count =
    saved.title !== draft.title ||
    saved.subject !== draft.subject ||
    saved.theme_override !== draft.theme_override
      ? 1
      : 0;
  const length = Math.max(saved.slides.length, draft.slides.length);
  for (let index = 0; index < length; index += 1) {
    if (JSON.stringify(saved.slides[index]) !== JSON.stringify(draft.slides[index])) count += 1;
  }
  return count;
}

/** Eksport fayli (backend `GET {id}/export/` bilan bir xil format) — saqlanmagan qoralamadan ham. */
export function toDeckExport(draft: DeckDraft): DeckExport {
  return {
    format: DECK_FORMAT,
    version: DECK_VERSION,
    title: draft.title,
    subject: draft.subject,
    slides: draft.slides,
  };
}

/** Fayl nomi: `kvadrat-tenglama.presentation.json` (lotin harflari, raqam, chiziqcha). */
export function exportFileName(title: string): string {
  const stem = title
    .toLowerCase()
    .replace(/[ʻʼ'`‘’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${stem || "taqdimot"}.presentation.json`;
}

export type ParsedJson = { ok: true; value: unknown } | { ok: false };

export function parseJson(text: string): ParsedJson {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/**
 * Tekshirilgan import yoki namunani qoralamaga qo'llash: slaydlar almashadi, fan berilgan bo'lsa u ham.
 * Nom o'zgarmaydi — u mavzuniki (boshqa mavzu eksporti yoki namuna nomi tushib qolmasin).
 */
export function applyImport(
  draft: DeckDraft,
  deck: Pick<DeckImportPreview, "slides"> & { subject?: PresentationTheme | null },
): DeckDraft {
  return { ...draft, subject: deck.subject ?? draft.subject, slides: deck.slides };
}

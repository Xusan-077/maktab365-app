import { FIELD_LIMITS, SLIDE_TYPES } from "./schema";
import type { PptxTemplate, SlideTypes } from "./types";

/**
 * Yangi tizim («type bo'yicha chizish»): shablon faqat fon beradi, slaydni server chizadi.
 * Yangi type'lar faqat backend'da tekshiriladi — type'lar va limitlar `slide-types/` API'dan.
 * Eski 8 type (`schema.ts`, zod) eski shablonlar uchun qoladi.
 */
export type DeckMode = "legacy" | "design";

export interface FieldLimit {
  min?: number;
  max?: number;
}

const LEGACY = new Set<string>(SLIDE_TYPES);

/** JSON'da eski 8 type'dan boshqasi bormi (masalan `cards_4`). */
export function usesNewTypes(raw: unknown): boolean {
  const slides = (raw as { slides?: unknown } | null)?.slides;
  if (!Array.isArray(slides)) return false;
  return slides.some((slide) => {
    const type = (slide as { type?: unknown } | null)?.type;
    return typeof type === "string" && !LEGACY.has(type);
  });
}

/** Qaysi qoidalar: shablon turi bo'yicha; shablon tanlanmagan bo'lsa — JSON'dagi type'lar. */
export function deckMode(template: PptxTemplate | undefined, raw: unknown): DeckMode {
  if (template) return template.kind === "design" ? "design" : "legacy";
  return usesNewTypes(raw) ? "design" : "legacy";
}

/** Limit topuvchi: `(type, "items.*.title")` → `{min, max}`. */
export type LimitLookup = (type: string, key: string) => FieldLimit | undefined;

/** Eski type'lar — `schema.ts` jadvali. */
export const legacyLimits: LimitLookup = (_type, key) => FIELD_LIMITS[key];

/** `slide-types/` javobidan limit topuvchi; to'plam (`slides`) — `min_slides`/`max_slides`. */
export function designLimits(types: SlideTypes): LimitLookup {
  const table = new Map<string, FieldLimit>();
  for (const item of types.types) {
    for (const field of item.fields) {
      table.set(`${item.type}|${field.path}`, {
        min: field.min ?? undefined,
        max: field.max ?? undefined,
      });
    }
  }
  return (type, key) => {
    if (key === "slides") return { min: types.min_slides, max: types.max_slides };
    return table.get(`${type}|${key}`);
  };
}

/** Namuna kartasidagi qisqa ko'rinish: «≤ 60 belgi», «1–4 ta». */
export function limitSummary(field: SlideTypes["types"][number]["fields"][number]): {
  kind: "chars" | "count" | "range" | "boolean";
  min: number;
  max: number;
} {
  const min = field.min ?? 0;
  const max = field.max ?? 0;
  if (field.kind === "text") return { kind: "chars", min, max };
  if (field.kind === "list") return { kind: "count", min, max };
  if (field.kind === "boolean") return { kind: "boolean", min, max };
  return { kind: "range", min, max };
}

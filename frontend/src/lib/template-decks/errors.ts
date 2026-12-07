import { legacyLimits, type LimitLookup } from "./design";
import type { DeckErrors } from "./schema";

/** `templateDecks.errors` nom maydonidagi tarjimon (next-intl `t`). */
export type ErrorTranslate = (key: string, values?: Record<string, string | number>) => string;

const SLIDE_PATH = /^slides\.(\d+)(?:\.(.+))?$/;

/** `items.0` → `items[1]`, `stats.2.value` → `stats[3].value`. */
const fieldLabel = (rest: string) =>
  rest.replace(/\.(\d+)(?=\.|$)/g, (_, index) => `[${Number(index) + 1}]`);

/** Limit jadvali kaliti: raqamli bo'laklar `*` ga (`rows.2.1` → `rows.*.*`). */
const limitKey = (rest: string) => rest.replace(/\.\d+(?=\.|$)/g, ".*");

const typeAt = (slides: unknown, index: number): string => {
  const slide = Array.isArray(slides)
    ? (slides[index] as { type?: unknown } | undefined)
    : undefined;
  return typeof slide?.type === "string" ? slide.type : "?";
};

/** `layout_missing:content` → `layout_missing_content` (i18n kalitida `:` bo'lmasin). */
const messageKey = (code: string) => code.replace(/:/g, "_");

/**
 * Backend/zod xatolari (`slides.4.items` → `["too_many"]`) → o'zbekcha jumlalar:
 * «5-slayd: points turida items 8 tadan oshmasligi kerak». `slides` — foydalanuvchi yuborgan
 * JSON'ning `slides` ro'yxati (slayd turini aytish uchun). `limits` — eski type'lar jadvali yoki
 * yangi type'lar uchun `slide-types/` dan (`designLimits`).
 */
export function describeDeckErrors(
  errors: DeckErrors,
  slides: unknown,
  t: ErrorTranslate,
  limits: LimitLookup = legacyLimits,
): string[] {
  const lines: string[] = [];
  for (const [path, codes] of Object.entries(errors)) {
    const match = SLIDE_PATH.exec(path);
    for (const code of codes) {
      if (!match) {
        // To'plam darajasi: `slides` (soni), `deck`, `subject`…
        const range = limits("", path) ?? {};
        lines.push(
          t(`deck.${messageKey(code)}`, { field: path, min: range.min ?? 0, max: range.max ?? 0 }),
        );
        continue;
      }
      const index = Number(match[1]);
      const rest = match[2] ?? "";
      const type = typeAt(slides, index);
      const range = limits(type, limitKey(rest)) ?? {};
      lines.push(
        t(messageKey(code), {
          slide: index + 1,
          type,
          field: fieldLabel(rest) || "type",
          row: Number(/^rows\.(\d+)$/.exec(rest)?.[1] ?? 0) + 1,
          min: range.min ?? 0,
          max: range.max ?? 0,
        }),
      );
    }
  }
  return lines;
}

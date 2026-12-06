import { FIELD_LIMITS, type DeckErrors } from "./schema";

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

/**
 * Backend/zod xatolari (`slides.4.items` → `["too_many"]`) → o'zbekcha jumlalar:
 * «5-slayd: points turida items 8 tadan oshmasligi kerak». `slides` — foydalanuvchi yuborgan
 * JSON'ning `slides` ro'yxati (slayd turini aytish uchun).
 */
export function describeDeckErrors(
  errors: DeckErrors,
  slides: unknown,
  t: ErrorTranslate,
): string[] {
  const lines: string[] = [];
  for (const [path, codes] of Object.entries(errors)) {
    const match = SLIDE_PATH.exec(path);
    for (const code of codes) {
      if (!match) {
        // To'plam darajasi: `slides` (soni), `deck`, `subject`…
        const limits = FIELD_LIMITS[path] ?? {};
        lines.push(t(`deck.${code}`, { field: path, min: limits.min ?? 0, max: limits.max ?? 0 }));
        continue;
      }
      const index = Number(match[1]);
      const rest = match[2] ?? "";
      const limits = FIELD_LIMITS[limitKey(rest)] ?? {};
      lines.push(
        t(code, {
          slide: index + 1,
          type: typeAt(slides, index),
          field: fieldLabel(rest) || "type",
          row: Number(/^rows\.(\d+)$/.exec(rest)?.[1] ?? 0) + 1,
          min: limits.min ?? 0,
          max: limits.max ?? 0,
        }),
      );
    }
  }
  return lines;
}

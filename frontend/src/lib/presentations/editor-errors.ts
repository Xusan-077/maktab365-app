/**
 * Backend tekshiruv xatolari (`rules.validate_slides`, `preview_import`): `{yo'l: [kod]}`.
 * Yo'l: `slides` (to'plam), `slides.3` (slayd), `slides.3.questions.1.answer` (maydon),
 * yoki slayddan tashqari (`title`, `subject`, `format`, `version`).
 */

export type ErrorMap = Record<string, string[]>;

export interface FieldError {
  /** Slayd ichidagi yo'l (`["questions", 1, "answer"]`); bo'sh — butun slayd. */
  path: (string | number)[];
  codes: string[];
}

export interface GroupedErrors {
  /** Slaydga bog'lanmagan: `slides` (to'plam qoidalari) va boshqa maydonlar. */
  deck: { field: string; codes: string[] }[];
  /** Slayd indeksi → xatolar (indeks tartibida). */
  slides: Map<number, FieldError[]>;
}

const segment = (part: string): string | number => (/^\d+$/.test(part) ? Number(part) : part);

export function groupErrors(errors: ErrorMap | undefined | null): GroupedErrors {
  const grouped: GroupedErrors = { deck: [], slides: new Map() };
  if (!errors) return grouped;
  for (const [key, raw] of Object.entries(errors)) {
    const codes = Array.isArray(raw) ? raw.filter((code) => typeof code === "string") : [];
    if (codes.length === 0) continue;
    const [head, index, ...rest] = key.split(".");
    if (head === "slides" && index !== undefined && /^\d+$/.test(index)) {
      const list = grouped.slides.get(Number(index)) ?? [];
      list.push({ path: rest.map(segment), codes });
      grouped.slides.set(Number(index), list);
    } else {
      grouped.deck.push({ field: key, codes });
    }
  }
  grouped.slides = new Map([...grouped.slides.entries()].sort(([a], [b]) => a - b));
  return grouped;
}

export const pathKey = (path: readonly (string | number)[]) => path.join(".");

/** Bitta slayd xatolari maydon yo'li bo'yicha: `{"questions.1.answer": ["answer_out_of_range"]}`. */
export function slideFieldErrors(grouped: GroupedErrors, index: number): ErrorMap {
  const result: ErrorMap = {};
  for (const error of grouped.slides.get(index) ?? []) {
    const key = pathKey(error.path);
    result[key] = [...(result[key] ?? []), ...error.codes];
  }
  return result;
}

export function slideErrorCount(grouped: GroupedErrors, index: number): number {
  return (grouped.slides.get(index) ?? []).reduce((sum, error) => sum + error.codes.length, 0);
}

/** `ApiError.details` dan xato xaritasi: faqat `validation_error` da (aks holda `null`). */
export function errorMapFrom(code: string | undefined, details: unknown): ErrorMap | null {
  if (code !== "validation_error" || !details || typeof details !== "object") return null;
  const map: ErrorMap = {};
  for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
    if (Array.isArray(value)) map[key] = value.filter((item) => typeof item === "string");
  }
  return Object.keys(map).length > 0 ? map : null;
}

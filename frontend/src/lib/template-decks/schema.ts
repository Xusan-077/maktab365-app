import { z } from "zod";

/**
 * Shablonli taqdimot (JSON) sxemasi. Backend `apps/presentations/deck_schemas.py` bilan bir xil
 * qoidalar va xato kodlari; umumiy holatlar `contracts/fixtures/template-deck-rules.json`.
 * Matn faqat matn sifatida chiziladi (HTML qabul qilinmaydi: backend uni olib tashlaydi,
 * frontend `dangerouslySetInnerHTML` ishlatmaydi).
 */
export const MIN_SLIDES = 10;
export const MAX_SLIDES = 16;
/** Slayd sahifaga sig'masa bo'linadi (`split.ts`). */
export const SPLIT_ITEMS = 4;
export const SPLIT_ROWS = 6;
export const MAX_ITEMS = 8;
export const MAX_ROWS = 12;

export const SLIDE_TYPES = [
  "title",
  "plan",
  "definition",
  "points",
  "facts",
  "table",
  "quiz",
  "summary",
] as const;
export type DeckSlideType = (typeof SLIDE_TYPES)[number];

const text = (max: number) => z.string().trim().min(1).max(max);
const items = z.array(text(120)).min(1).max(MAX_ITEMS);

const titleSlide = z.strictObject({
  type: z.literal("title"),
  title: text(60),
  subtitle: text(120).optional(),
});
const planSlide = z.strictObject({ type: z.literal("plan"), items });
const definitionSlide = z.strictObject({
  type: z.literal("definition"),
  term: text(60),
  text: text(300),
});
const pointsSlide = z.strictObject({ type: z.literal("points"), title: text(60), items });
const factsSlide = z.strictObject({
  type: z.literal("facts"),
  title: text(60),
  stats: z
    .array(z.strictObject({ value: text(20), label: text(60) }))
    .min(1)
    .max(4),
});
const tableSlide = z.strictObject({
  type: z.literal("table"),
  title: text(60),
  columns: z.array(text(40)).min(2).max(5),
  rows: z
    .array(z.array(text(60)).min(2).max(5))
    .min(1)
    .max(MAX_ROWS),
});
const quizSlide = z.strictObject({
  type: z.literal("quiz"),
  question: text(160),
  options: z.array(text(80)).min(4).max(4),
  answer: z.number().int().min(0).max(3),
});
const summarySlide = z.strictObject({ type: z.literal("summary"), items });

export const slideSchema = z.discriminatedUnion("type", [
  titleSlide,
  planSlide,
  definitionSlide,
  pointsSlide,
  factsSlide,
  tableSlide,
  quizSlide,
  summarySlide,
]);

export type DeckSlide = z.infer<typeof slideSchema>;
export type SlideOf<T extends DeckSlideType> = Extract<DeckSlide, { type: T }>;

/** Yo'l (`slides.4.items`) → barqaror xato kodlari (backend bilan bir xil). */
export type DeckErrors = Record<string, string[]>;

export interface DeckValidation {
  slides: DeckSlide[];
  errors: DeckErrors;
}

const add = (errors: DeckErrors, path: string, code: string) => {
  const codes = (errors[path] ??= []);
  if (!codes.includes(code)) codes.push(code);
};

const valueAt = (root: unknown, path: PropertyKey[]): unknown =>
  path.reduce<unknown>(
    (node, key) =>
      node !== null && typeof node === "object"
        ? (node as Record<PropertyKey, unknown>)[key]
        : undefined,
    root,
  );

function issueCode(issue: z.core.$ZodIssue, slide: unknown, path: PropertyKey[]): string {
  const last = path[path.length - 1];
  switch (issue.code) {
    case "invalid_type":
      return valueAt(slide, path) === undefined ? "required" : "invalid_type";
    case "too_big":
      if (issue.origin === "string") return "too_long";
      if (issue.origin === "array") return last === "options" ? "exact_count" : "too_many";
      return "out_of_range";
    case "too_small":
      if (issue.origin === "string") return "required";
      if (issue.origin === "array") return last === "options" ? "exact_count" : "too_few";
      return "out_of_range";
    default:
      return "invalid_type";
  }
}

function collectSlideErrors(index: number, slide: unknown, error: z.ZodError, errors: DeckErrors) {
  const base = `slides.${index}`;
  for (const issue of error.issues) {
    const path = [...issue.path];
    if (issue.code === "invalid_union" || path[0] === "type") {
      const known = slide !== null && typeof slide === "object" && "type" in slide;
      add(errors, `${base}.type`, known ? "unknown_type" : "type_required");
    } else if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        add(errors, [base, ...path, key].join("."), "unknown_field");
      }
    } else {
      add(errors, [base, ...path].join("."), issueCode(issue, slide, path));
    }
  }
}

const typeOf = (slide: unknown): DeckSlideType | null => {
  const kind =
    slide !== null && typeof slide === "object" ? (slide as { type?: unknown }).type : null;
  return SLIDE_TYPES.find((type) => type === kind) ?? null;
};

/** `{ slides: [...] }` JSON'ini tekshiradi (backend `validate_deck` bilan bir xil natija). */
export function validateDeck(raw: unknown): DeckValidation {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return { slides: [], errors: { deck: ["invalid_type"] } };
  }
  const list = (raw as { slides?: unknown }).slides;
  if (!Array.isArray(list)) {
    return { slides: [], errors: { slides: [list === undefined ? "required" : "invalid_type"] } };
  }

  const errors: DeckErrors = {};
  const slides: DeckSlide[] = [];
  list.forEach((item, index) => {
    const parsed = slideSchema.safeParse(item);
    if (!parsed.success) return collectSlideErrors(index, item, parsed.error, errors);
    slides.push(parsed.data);
    if (parsed.data.type === "table") {
      const width = parsed.data.columns.length;
      parsed.data.rows.forEach((row, rowIndex) => {
        if (row.length !== width)
          add(errors, `slides.${index}.rows.${rowIndex}`, "row_length_mismatch");
      });
    }
  });

  if (list.length < MIN_SLIDES) add(errors, "slides", "too_few");
  else if (list.length > MAX_SLIDES) add(errors, "slides", "too_many");
  if (list.length) {
    const first = typeOf(list[0]);
    const last = typeOf(list[list.length - 1]);
    if (first && first !== "title") add(errors, "slides.0.type", "first_must_be_title");
    if (last && last !== "summary") {
      add(errors, `slides.${list.length - 1}.type`, "last_must_be_summary");
    }
  }
  return { slides, errors };
}

/** Xato xabari uchun: `type` → maydon → `{min, max}` (xabardagi "8 tadan oshmasligi kerak"). */
export const FIELD_LIMITS: Record<string, { min?: number; max?: number }> = {
  title: { max: 60 },
  subtitle: { max: 120 },
  term: { max: 60 },
  text: { max: 300 },
  question: { max: 160 },
  items: { min: 1, max: MAX_ITEMS },
  "items.*": { max: 120 },
  stats: { min: 1, max: 4 },
  "stats.*.value": { max: 20 },
  "stats.*.label": { max: 60 },
  columns: { min: 2, max: 5 },
  "columns.*": { max: 40 },
  rows: { min: 1, max: MAX_ROWS },
  "rows.*.*": { max: 60 },
  options: { min: 4, max: 4 },
  "options.*": { max: 80 },
  answer: { min: 0, max: 3 },
  slides: { min: MIN_SLIDES, max: MAX_SLIDES },
};

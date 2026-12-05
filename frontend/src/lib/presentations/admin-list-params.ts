import { DECK_THEMES } from "./themes";
import type { PresentationListParams } from "./admin-api";

type Raw = { get(name: string): string | null };

const STATUS_TO_URL: Record<NonNullable<PresentationListParams["status"]>, string> = {
  draft: "qoralama",
  published: "nashr",
};

const SLUG = /^[a-z0-9-]{1,80}$/;

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

/**
 * `/admin/taqdimotlar` filtrlari URL'da:
 * `?q=&sinf=&fan=<kitob fani slug'i>&tema=<math|bio|…>&holat=qoralama|nashr&sahifa=`.
 */
export function parsePresentationListParams(params: Raw): PresentationListParams {
  const grade = positiveInt(params.get("sinf"));
  const subject = params.get("fan") ?? "";
  const theme = params.get("tema");
  const statusRaw = params.get("holat");
  const page = positiveInt(params.get("sahifa"));
  const result: PresentationListParams = {};
  const q = params.get("q")?.trim();
  if (q) result.q = q.slice(0, 100);
  if (grade !== undefined && grade <= 11) result.grade = grade;
  if (SLUG.test(subject)) result.book_subject = subject;
  const themeKey = DECK_THEMES.find((key) => key === theme);
  if (themeKey) result.subject = themeKey;
  const status = (Object.keys(STATUS_TO_URL) as (keyof typeof STATUS_TO_URL)[]).find(
    (key) => STATUS_TO_URL[key] === statusRaw,
  );
  if (status) result.status = status;
  if (page && page > 1) result.page = page;
  return result;
}

/** Kanonik URL query (bo'shlar va 1-sahifa yozilmaydi). */
export function serializePresentationListParams(params: PresentationListParams): string {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.grade) query.set("sinf", String(params.grade));
  if (params.book_subject) query.set("fan", params.book_subject);
  if (params.subject) query.set("tema", params.subject);
  if (params.status) query.set("holat", STATUS_TO_URL[params.status]);
  if (params.page && params.page > 1) query.set("sahifa", String(params.page));
  return query.toString();
}

/** Filtr o'zgarganda sahifa 1 ga qaytadi (`patch.page` berilmasa); `undefined` kalitlar olib tashlanadi. */
export function withPresentationFilter(
  params: PresentationListParams,
  patch: Partial<PresentationListParams>,
): PresentationListParams {
  const next: PresentationListParams = { ...params, ...patch, page: patch.page };
  for (const key of Object.keys(next) as (keyof PresentationListParams)[]) {
    if (next[key] === undefined) delete next[key];
  }
  return next;
}

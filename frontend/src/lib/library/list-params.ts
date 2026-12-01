import type { LibraryListParams } from "./admin-api";

type Raw = { get(name: string): string | null };

const LANGUAGES = ["uz", "ru", "en"] as const;
const STATUSES = ["published", "draft"] as const;
const TYPE_SLUG = /^[a-z0-9-]{1,120}$/;

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

/** Admin Kutubxona URL'i (`?q=&type=&grade=&language=&status=&page=`) → so'rov; yaroqsizlari tashlanadi. */
export function parseLibraryParams(params: Raw): LibraryListParams {
  const type = params.get("type");
  const grade = positiveInt(params.get("grade"));
  const language = params.get("language");
  const status = params.get("status");
  return {
    search: params.get("q")?.trim() || undefined,
    type: type && TYPE_SLUG.test(type) ? type : undefined,
    grade: grade !== undefined && grade <= 11 ? grade : undefined,
    language: LANGUAGES.find((value) => value === language),
    status: STATUSES.find((value) => value === status),
    page: positiveInt(params.get("page")),
  };
}

/** So'rov → URL query (kanonik tartib; bo'sh qiymatlar va 1-sahifa yozilmaydi). */
export function serializeLibraryParams(params: LibraryListParams): string {
  const query = new URLSearchParams();
  if (params.search) query.set("q", params.search);
  if (params.type) query.set("type", params.type);
  if (params.grade) query.set("grade", String(params.grade));
  if (params.language) query.set("language", params.language);
  if (params.status) query.set("status", params.status);
  if (params.page && params.page > 1) query.set("page", String(params.page));
  return query.toString();
}

/** Filtr o'zgarganda sahifa 1 ga qaytadi (`patch.page` berilmasa). */
export function withLibraryFilter(
  params: LibraryListParams,
  patch: Partial<LibraryListParams>,
): LibraryListParams {
  return { ...params, ...patch, page: patch.page };
}

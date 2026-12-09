import { WORD_LANGUAGES, WORD_LEVELS, type WordLanguage, type WordLevel } from "./logic";

/** Admin ro'yxati filtrlari URL'da: `?q=&til=&daraja=&holat=faol|nofaol&sahifa=`. */
export interface VocabularyParams {
  q?: string;
  language?: WordLanguage;
  level?: WordLevel;
  active?: boolean;
  page?: number;
}

type Search = { get(name: string): string | null };

export function parseVocabularyParams(search: Search): VocabularyParams {
  const page = Number(search.get("sahifa") ?? search.get("page"));
  const state = search.get("holat");
  return {
    q: search.get("q")?.trim() || undefined,
    language: WORD_LANGUAGES.find((value) => value === search.get("til")),
    level: WORD_LEVELS.find((value) => value === search.get("daraja")),
    active: state === "faol" ? true : state === "nofaol" ? false : undefined,
    page: Number.isInteger(page) && page > 1 ? page : undefined,
  };
}

export function serializeVocabularyParams(params: VocabularyParams): string {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.language) query.set("til", params.language);
  if (params.level) query.set("daraja", params.level);
  if (params.active !== undefined) query.set("holat", params.active ? "faol" : "nofaol");
  if (params.page && params.page > 1) query.set("sahifa", String(params.page));
  return query.toString();
}

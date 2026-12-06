import { ROUTES } from "@/lib/utils/routes";
import type { DeckCatalogFilters } from "./api";

export const CATALOG_QUERY_MAX_LENGTH = 100;
const GRADES = Array.from({ length: 11 }, (_, index) => index + 1);

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

const first = (params: Params, key: string): string | undefined => {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
};

/** Filtrlar URL'da: `?q=&sinf=&fan=` (darsliklar katalogi bilan bir xil nomlar). */
export function parseDeckFilters(params: Params): DeckCatalogFilters {
  const q = first(params, "q")?.trim().slice(0, CATALOG_QUERY_MAX_LENGTH) || undefined;
  const gradeRaw = Number(first(params, "sinf"));
  const grade = GRADES.includes(gradeRaw) ? gradeRaw : undefined;
  const subjectRaw = first(params, "fan")?.trim();
  const subject = subjectRaw && /^[a-z0-9-]{1,80}$/.test(subjectRaw) ? subjectRaw : undefined;
  return { q, grade, subject };
}

export function deckCatalogHref(filters: DeckCatalogFilters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.grade) params.set("sinf", String(filters.grade));
  if (filters.subject) params.set("fan", filters.subject);
  const query = params.toString();
  return query ? `${ROUTES.decks}?${query}` : ROUTES.decks;
}

export const hasDeckFilters = (filters: DeckCatalogFilters) =>
  Boolean(filters.q || filters.grade || filters.subject);

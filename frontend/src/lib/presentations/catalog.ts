import type { components } from "@/lib/api/schema";
import { ROUTES } from "@/lib/utils/routes";
import { plainText } from "./rich-text";
import { INTERACTIVE_SLIDE_TYPES, type SlideType } from "./types";

/** Ochiq katalog kartasi (`GET presentations/`): slaydlarsiz yig'ma. */
export type PresentationCard = components["schemas"]["PresentationCard"];
export type PresentationCardPage = components["schemas"]["PaginatedPresentationCardList"];
export type PresentationFacets = components["schemas"]["PresentationFacets"];

/** `/presentations` filtrlari URL'da: `?q=&sinf=&fan=` (darsliklar katalogi bilan bir xil nomlar). */
export interface PresentationCatalogFilters {
  q?: string;
  grade?: number;
  subject?: string;
}

export const CATALOG_PAGE_SIZE = 12;
export const CATALOG_QUERY_MAX_LENGTH = 100;
const GRADES = Array.from({ length: 11 }, (_, index) => index + 1);

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

const first = (params: Params, key: string): string | undefined => {
  const value = params instanceof URLSearchParams ? params.get(key) : params[key];
  return (Array.isArray(value) ? value[0] : value) ?? undefined;
};

/** Yaroqsiz qiymatlar tashlanadi (qo'lda yozilgan URL sahifani buzmasin). */
export function parseCatalogFilters(params: Params): PresentationCatalogFilters {
  const q = first(params, "q")?.trim().slice(0, CATALOG_QUERY_MAX_LENGTH) || undefined;
  const gradeRaw = Number(first(params, "sinf"));
  const grade = GRADES.includes(gradeRaw) ? gradeRaw : undefined;
  const subjectRaw = first(params, "fan")?.trim();
  const subject = subjectRaw && /^[a-z0-9-]{1,80}$/.test(subjectRaw) ? subjectRaw : undefined;
  return { q, grade, subject };
}

/** Filtrlar → `/presentations?q=…&sinf=…&fan=…` (bo'shlari tashlanadi; tartib barqaror). */
export function catalogHref(
  filters: PresentationCatalogFilters,
  path: string = ROUTES.presentations,
): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.grade) params.set("sinf", String(filters.grade));
  if (filters.subject) params.set("fan", filters.subject);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export const hasCatalogFilters = (filters: PresentationCatalogFilters) =>
  Boolean(filters.q || filters.grade || filters.subject);

/** Kartadagi qisqa tavsif: belgilarsiz, so'z o'rtasida kesilmaydi. */
export function cardSummary(source: string, max = 140): string {
  const text = plainText(source).replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, "")}…`;
}

/** Kartadagi «nimalar bor» qatori: avval interaktivlar, so'ng test; oddiy turlar ko'rsatilmaydi. */
export function featuredSlideTypes(types: readonly string[]): SlideType[] {
  const known = types.filter((type): type is SlideType => type.length > 0) as SlideType[];
  const interactive = known.filter((type) => INTERACTIVE_SLIDE_TYPES.has(type));
  return known.includes("quiz") ? [...interactive, "quiz"] : interactive;
}

import type { AdminDeckListParams } from "@/lib/template-decks/admin-api";
import type { DeckSource, DeckStatus } from "@/lib/template-decks/types";

type Raw = { get(name: string): string | null };

/** `/admin/presentations` bo'limlari (tablar): `?bolim=shablonlar|analitika`, standart — ro'yxat. */
export type DeckAdminSection = "list" | "templates" | "analytics";
export const DECK_SECTION_PARAM = "bolim";
const SECTION_TO_URL: Record<Exclude<DeckAdminSection, "list">, string> = {
  templates: "shablonlar",
  analytics: "analitika",
};

export function deckAdminSection(params: Raw): DeckAdminSection {
  const raw = params.get(DECK_SECTION_PARAM);
  if (raw === SECTION_TO_URL.templates) return "templates";
  if (raw === SECTION_TO_URL.analytics) return "analytics";
  return "list";
}

/** Bo'lim havolasi (query): ro'yxat — bo'sh. */
export function deckSectionQuery(section: DeckAdminSection): string {
  return section === "list" ? "" : `?${DECK_SECTION_PARAM}=${SECTION_TO_URL[section]}`;
}

/**
 * Ro'yxat filtrlari, URL'da `?q=&tur=pptx|pdf|html|kod&holat=nashr|qoralama&sinf=&fan=&sahifa=`.
 * «Tur» foydalanuvchi tushunchasi: PPTX = `json` manba (PPTX shablonli), «kod» — `template`.
 */
export type DeckKindFilter = "pptx" | "pdf" | "html" | "template";
export interface DeckListParams {
  search?: string;
  kind?: DeckKindFilter;
  status?: DeckStatus;
  grade?: number;
  subject?: string;
  page?: number;
}

export const DECK_KINDS: readonly DeckKindFilter[] = ["pptx", "pdf", "html", "template"];
export const DECK_STATUSES: readonly DeckStatus[] = ["published", "draft"];

const KIND_TO_URL: Record<DeckKindFilter, string> = {
  pptx: "pptx",
  pdf: "pdf",
  html: "html",
  template: "kod",
};
const KIND_TO_SOURCE: Record<DeckKindFilter, DeckSource> = {
  pptx: "json",
  pdf: "pdf",
  html: "html",
  template: "template",
};
const STATUS_TO_URL: Record<DeckStatus, string> = { published: "nashr", draft: "qoralama" };
const SLUG = /^[a-z0-9-]{1,80}$/;

function positiveInt(value: string | null): number | undefined {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const n = Number(value);
  return n >= 1 ? n : undefined;
}

export function parseDeckListParams(params: Raw): DeckListParams {
  const grade = positiveInt(params.get("sinf"));
  const subject = params.get("fan") ?? "";
  const kind = params.get("tur");
  const status = params.get("holat");
  return {
    search: params.get("q")?.trim().slice(0, 100) || undefined,
    kind: DECK_KINDS.find((key) => KIND_TO_URL[key] === kind),
    status: DECK_STATUSES.find((key) => STATUS_TO_URL[key] === status),
    grade: grade !== undefined && grade <= 11 ? grade : undefined,
    subject: SLUG.test(subject) ? subject : undefined,
    page: positiveInt(params.get("sahifa")),
  };
}

/** Filtrlar → URL query (kanonik tartib; bo'sh qiymatlar va 1-sahifa yozilmaydi). */
export function serializeDeckListParams(params: DeckListParams): string {
  const query = new URLSearchParams();
  if (params.search) query.set("q", params.search);
  if (params.kind) query.set("tur", KIND_TO_URL[params.kind]);
  if (params.status) query.set("holat", STATUS_TO_URL[params.status]);
  if (params.grade) query.set("sinf", String(params.grade));
  if (params.subject) query.set("fan", params.subject);
  if (params.page && params.page > 1) query.set("sahifa", String(params.page));
  const text = query.toString();
  return text ? `?${text}` : "";
}

/** Filtrlar → admin API so'rovi. */
export function deckListQuery(params: DeckListParams): AdminDeckListParams {
  return {
    q: params.search,
    source: params.kind ? KIND_TO_SOURCE[params.kind] : undefined,
    status: params.status,
    grade: params.grade,
    subject: params.subject,
    page: params.page ?? 1,
  };
}

export const hasDeckFilters = (params: DeckListParams) =>
  Boolean(params.search || params.kind || params.status || params.grade || params.subject);

import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { DeckCardPage, DeckFacets, Deck } from "./types";

export const DECKS_PAGE_SIZE = 12;

export interface DeckCatalogFilters {
  q?: string;
  grade?: number;
  subject?: string;
}

const toQuery = (filters: DeckCatalogFilters) => ({
  ...(filters.q && { q: filters.q }),
  ...(filters.grade && { grade: filters.grade }),
  ...(filters.subject && { subject: filters.subject }),
});

/** Ochiq taqdimotlar API'si (`/api/v1/decks/`): mehmonga ham. */
export class TemplateDecksApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(
    filters: DeckCatalogFilters,
    page = 1,
    pageSize = DECKS_PAGE_SIZE,
  ): Promise<DeckCardPage> {
    return unwrap(
      await this.client.GET("/api/v1/decks/", {
        params: { query: { ...toQuery(filters), page, page_size: pageSize } },
      }),
    );
  }

  async facets(filters: DeckCatalogFilters): Promise<DeckFacets> {
    return unwrap(
      await this.client.GET("/api/v1/decks/facets/", { params: { query: toQuery(filters) } }),
    );
  }

  async get(id: string): Promise<Deck> {
    return unwrap(await this.client.GET("/api/v1/decks/{id}/", { params: { path: { id } } }));
  }
}

let instance: TemplateDecksApi | undefined;

export function getTemplateDecksApi(): TemplateDecksApi {
  instance ??= new TemplateDecksApi();
  return instance;
}

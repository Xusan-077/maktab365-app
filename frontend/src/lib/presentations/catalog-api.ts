import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import { retryUnlessClientError } from "@/lib/api/retry";
import {
  CATALOG_PAGE_SIZE,
  type PresentationCardPage,
  type PresentationCatalogFilters,
  type PresentationFacets,
} from "./catalog";
import type { Presentation } from "./types";

const toQuery = (filters: PresentationCatalogFilters) => ({
  ...(filters.q && { q: filters.q }),
  ...(filters.grade && { grade: filters.grade }),
  ...(filters.subject && { subject: filters.subject }),
});

/**
 * Ochiq taqdimotlar API'si — barcha manbalar bitta joyda (`GET presentations/`,
 * `presentations/facets/`, `presentations/{id}/`); mehmonga ham.
 */
export class PresentationCatalogApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(
    filters: PresentationCatalogFilters,
    page = 1,
    pageSize = CATALOG_PAGE_SIZE,
  ): Promise<PresentationCardPage> {
    return unwrap(
      await this.client.GET("/api/v1/presentations/", {
        params: { query: { ...toQuery(filters), page, page_size: pageSize } },
      }),
    );
  }

  async facets(filters: PresentationCatalogFilters): Promise<PresentationFacets> {
    return unwrap(
      await this.client.GET("/api/v1/presentations/facets/", {
        params: { query: toQuery(filters) },
      }),
    );
  }

  /** Anonim sanagich: taqdimot ochildi (faqat son; xato o'qishga ta'sir qilmaydi). */
  async recordOpen(id: string): Promise<void> {
    await this.client.POST("/api/v1/presentations/{id}/stats/", {
      params: { path: { id } },
      body: { kind: "open" },
    });
  }

  async get(id: string): Promise<Presentation> {
    return unwrap(
      await this.client.GET("/api/v1/presentations/{id}/", { params: { path: { id } } }),
    );
  }
}

let instance: PresentationCatalogApi | undefined;

export function getPresentationCatalogApi(): PresentationCatalogApi {
  instance ??= new PresentationCatalogApi();
  return instance;
}

export const presentationCatalogKeys = {
  root: ["presentations", "catalog"] as const,
  list: (filters: PresentationCatalogFilters) =>
    ["presentations", "catalog", "list", filters] as const,
  facets: (filters: PresentationCatalogFilters) =>
    ["presentations", "catalog", "facets", filters] as const,
  detail: (id: string) => ["presentations", "detail", id] as const,
};

export const presentationCatalogQueries = {
  list: (filters: PresentationCatalogFilters) =>
    infiniteQueryOptions({
      queryKey: presentationCatalogKeys.list(filters),
      queryFn: ({ pageParam }) => getPresentationCatalogApi().list(filters, pageParam),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
      staleTime: 60_000,
      placeholderData: (previous) => previous,
    }),
  facets: (filters: PresentationCatalogFilters) =>
    queryOptions({
      queryKey: presentationCatalogKeys.facets(filters),
      queryFn: () => getPresentationCatalogApi().facets(filters),
      staleTime: 60_000,
      placeholderData: (previous) => previous,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: presentationCatalogKeys.detail(id),
      queryFn: () => getPresentationCatalogApi().get(id),
      staleTime: 60_000,
      retry: retryUnlessClientError,
    }),
};

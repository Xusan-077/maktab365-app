import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { retryUnlessClientError } from "@/lib/api/retry";
import { getTemplateDecksAdminApi, type AdminDeckListParams } from "./admin-api";
import { getTemplateDecksApi, type DeckCatalogFilters } from "./api";

export const deckKeys = {
  root: ["template-decks"] as const,
  list: (filters: DeckCatalogFilters) => ["template-decks", "list", filters] as const,
  facets: (filters: DeckCatalogFilters) => ["template-decks", "facets", filters] as const,
  detail: (id: string) => ["template-decks", "detail", id] as const,
  admin: [...ADMIN_ROOT_KEY, "template-decks"] as const,
  adminList: (params: AdminDeckListParams) =>
    [...ADMIN_ROOT_KEY, "template-decks", params] as const,
  pptxTemplates: [...ADMIN_ROOT_KEY, "template-decks", "pptx-templates"] as const,
};

/** PPTX taqdimot fonda tayyorlanayotgan bo'lsa ro'yxat har 3 s yangilanadi. */
export const RENDER_POLL_MS = 3000;
const rendering = (status: string | undefined) => status === "queued" || status === "processing";

export const deckQueries = {
  list: (filters: DeckCatalogFilters) =>
    infiniteQueryOptions({
      queryKey: deckKeys.list(filters),
      queryFn: ({ pageParam }) => getTemplateDecksApi().list(filters, pageParam),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
      placeholderData: keepPreviousData,
      staleTime: 60_000,
    }),
  facets: (filters: DeckCatalogFilters) =>
    queryOptions({
      queryKey: deckKeys.facets(filters),
      queryFn: () => getTemplateDecksApi().facets(filters),
      placeholderData: keepPreviousData,
      staleTime: 60_000,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: deckKeys.detail(id),
      queryFn: () => getTemplateDecksApi().get(id),
      staleTime: 60_000,
      retry: retryUnlessClientError,
    }),
  adminList: (params: AdminDeckListParams) =>
    queryOptions({
      queryKey: deckKeys.adminList(params),
      queryFn: () => getTemplateDecksAdminApi().list(params),
      placeholderData: keepPreviousData,
      refetchInterval: (query) =>
        query.state.data?.results.some((deck) => rendering(deck.render_status))
          ? RENDER_POLL_MS
          : false,
    }),
  pptxTemplates: () =>
    queryOptions({
      queryKey: deckKeys.pptxTemplates,
      queryFn: () => getTemplateDecksAdminApi().listTemplates(),
      staleTime: 30_000,
    }),
};

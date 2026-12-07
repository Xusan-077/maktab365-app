import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { getTemplateDecksAdminApi, type AdminDeckListParams } from "./admin-api";
import type { DeckDashboardPeriod } from "./types";

/** Admin taqdimotlar so'rovlari. Ochiq katalog va sahifa — `lib/presentations/catalog-api.ts`. */
export const deckKeys = {
  admin: [...ADMIN_ROOT_KEY, "template-decks"] as const,
  adminList: (params: AdminDeckListParams) =>
    [...ADMIN_ROOT_KEY, "template-decks", params] as const,
  pptxTemplates: [...ADMIN_ROOT_KEY, "template-decks", "pptx-templates"] as const,
  dashboard: (days: DeckDashboardPeriod) =>
    [...ADMIN_ROOT_KEY, "template-decks", "dashboard", days] as const,
};

/** PPTX taqdimot fonda tayyorlanayotgan bo'lsa ro'yxat har 3 s yangilanadi. */
export const RENDER_POLL_MS = 3000;
const rendering = (status: string | undefined) => status === "queued" || status === "processing";

export const deckQueries = {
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
  dashboard: (days: DeckDashboardPeriod) =>
    queryOptions({
      queryKey: deckKeys.dashboard(days),
      queryFn: () => getTemplateDecksAdminApi().dashboard(days),
      placeholderData: keepPreviousData,
      staleTime: 60_000,
    }),
};

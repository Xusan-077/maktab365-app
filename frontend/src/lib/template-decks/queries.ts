import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import { getTemplateDecksAdminApi, type AdminDeckListParams } from "./admin-api";
import type { DeckDashboardPeriod, TemplateThemePreviewPatch } from "./types";

/** Admin taqdimotlar so'rovlari. Ochiq katalog va sahifa — `lib/presentations/catalog-api.ts`. */
export const deckKeys = {
  admin: [...ADMIN_ROOT_KEY, "template-decks"] as const,
  adminList: (params: AdminDeckListParams) =>
    [...ADMIN_ROOT_KEY, "template-decks", params] as const,
  pptxTemplates: [...ADMIN_ROOT_KEY, "template-decks", "pptx-templates"] as const,
  dashboard: (days: DeckDashboardPeriod) =>
    [...ADMIN_ROOT_KEY, "template-decks", "dashboard", days] as const,
  slideTypes: [...ADMIN_ROOT_KEY, "template-decks", "slide-types"] as const,
  preview: (id: string) => [...ADMIN_ROOT_KEY, "template-decks", "preview", id] as const,
  themePreview: (id: string, patch: TemplateThemePreviewPatch) =>
    [...ADMIN_ROOT_KEY, "template-decks", "theme-preview", id, patch] as const,
};

/** PPTX taqdimot fonda tayyorlanayotgan bo'lsa ro'yxat har 3 s yangilanadi. */
export const RENDER_POLL_MS = 3000;
/** Shablon rasmi kutiladigan so'rovlar soni (~2 daqiqa). */
const TEMPLATE_PREVIEW_POLLS = 40;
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
      // Kartadagi rasm serverda fonda chiziladi: rasmsiz shablon bo'lsa bir muddat so'rab turiladi
      // (chizilmasa — masalan, LibreOffice yo'q — cheksiz so'ramaslik uchun chegara bor). Xuddi
      // shunday maket asosiy shablondan to'ldirilishi kutilayotgan (`pending`) shablon.
      refetchInterval: (query) =>
        query.state.data?.some(
          (template) => !template.preview_url || template.layout_fill === "pending",
        ) && query.state.dataUpdateCount < TEMPLATE_PREVIEW_POLLS
          ? RENDER_POLL_MS
          : false,
    }),
  /** Type'lar ro'yxati kod bilan birga o'zgaradi — sahifa ochiq turganda qayta so'ralmaydi. */
  slideTypes: () =>
    queryOptions({
      queryKey: deckKeys.slideTypes,
      queryFn: () => getTemplateDecksAdminApi().slideTypes(),
      staleTime: Infinity,
    }),
  /** Ko'rinish tayyor bo'lguncha har 2 s so'raladi. */
  preview: (id: string) =>
    queryOptions({
      queryKey: deckKeys.preview(id),
      queryFn: () => getTemplateDecksAdminApi().getPreview(id),
      refetchInterval: (query) => (rendering(query.state.data?.render_status) ? 2000 : false),
    }),
  /** Shablon ko'rigi: forma o'zgarishi bilan tema (saqlanmaydi); oldingi natija ko'rinib turadi. */
  themePreview: (id: string, patch: TemplateThemePreviewPatch) =>
    queryOptions({
      queryKey: deckKeys.themePreview(id, patch),
      queryFn: ({ signal }) => getTemplateDecksAdminApi().previewTemplateTheme(id, patch, signal),
      placeholderData: keepPreviousData,
      staleTime: Infinity,
      gcTime: 60_000,
      retry: false,
    }),
  dashboard: (days: DeckDashboardPeriod) =>
    queryOptions({
      queryKey: deckKeys.dashboard(days),
      queryFn: () => getTemplateDecksAdminApi().dashboard(days),
      placeholderData: keepPreviousData,
      staleTime: 60_000,
    }),
};

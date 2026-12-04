import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { ApiError } from "@/lib/api/types";
import {
  GAME_PREVIEW_PAGE_SIZE,
  GAME_SUBJECT_PAGE_SIZE,
  GAME_TOPICS_PER_SUBJECT,
  getGamesApi,
  type GameTopic,
} from "./api";
import type { GameFilters } from "./filters";

export const gameKeys = {
  root: ["games"] as const,
  topics: (filters: GameFilters) => ["games", "topics", filters] as const,
  preview: (filters: GameFilters) => ["games", "preview", filters] as const,
  topic: (slug: string) => ["games", "topic", slug] as const,
  facets: (filters: GameFilters) => ["games", "facets", filters] as const,
};

export const gameQueries = {
  /** `/games`: har fandan boshidagi `GAME_TOPICS_PER_SUBJECT` ta mavzu, fanlar tartibida. */
  preview: (filters: GameFilters) =>
    infiniteQueryOptions({
      queryKey: gameKeys.preview(filters),
      queryFn: ({ pageParam }) =>
        getGamesApi().topics(filters, pageParam, GAME_PREVIEW_PAGE_SIZE, GAME_TOPICS_PER_SUBJECT),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
      staleTime: 60_000,
      placeholderData: (previous) => previous,
    }),
  /** Fan kartasi ochilganda: shu fan mavzulari `GAME_SUBJECT_PAGE_SIZE` tadan. */
  subjectTopics: (filters: GameFilters) =>
    infiniteQueryOptions({
      queryKey: [...gameKeys.topics(filters), GAME_SUBJECT_PAGE_SIZE] as const,
      queryFn: ({ pageParam }) => getGamesApi().topics(filters, pageParam, GAME_SUBJECT_PAGE_SIZE),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
      staleTime: 60_000,
    }),
  topics: (filters: GameFilters) =>
    infiniteQueryOptions({
      queryKey: gameKeys.topics(filters),
      queryFn: ({ pageParam }) => getGamesApi().topics(filters, pageParam),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
      staleTime: 60_000,
      placeholderData: (previous) => previous,
    }),
  facets: (filters: GameFilters) =>
    queryOptions({
      queryKey: gameKeys.facets(filters),
      queryFn: () => getGamesApi().facets(filters),
      staleTime: 60_000,
      placeholderData: (previous) => previous,
    }),
  /** Mavzu sahifasidagi blok uchun: o'ynab bo'lmaydigan (savoli kam) mavzu — `null` (404). */
  topic: (slug: string) =>
    queryOptions({
      queryKey: gameKeys.topic(slug),
      queryFn: async (): Promise<GameTopic | null> => {
        try {
          return await getGamesApi().topic(slug);
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return null;
          throw error;
        }
      },
      staleTime: 5 * 60_000,
    }),
};

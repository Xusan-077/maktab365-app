import { infiniteQueryOptions, keepPreviousData, queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";
import type { components, operations } from "@/lib/api/schema";

export type Rating = components["schemas"]["Rating"];
export type RatingRow = components["schemas"]["RatingRow"];
export type RatingParams = NonNullable<operations["rating"]["parameters"]["query"]>;
export type Leaders = components["schemas"]["Leaders"];
export type LeaderRow = components["schemas"]["LeaderRow"];
export type LeadersScope = components["schemas"]["LeadersScopeEnum"];
export type RatingPeriod = components["schemas"]["PeriodEnum"];

const LEADERS_PAGE_SIZE = 100;

export const nextLeadersPage = (last: Leaders) =>
  last.page * last.page_size < last.count ? last.page + 1 : undefined;

/** Yuklangan sahifalar bitta ro'yxatga: qolgan maydonlar birinchi sahifadan. */
export const mergeLeaders = ({ pages }: { pages: Leaders[] }): Leaders => ({
  ...pages[0]!,
  results: pages.flatMap((page) => page.results),
});

export const ratingQueries = {
  list: (params: RatingParams) =>
    queryOptions({
      queryKey: ["rating", params] as const,
      queryFn: async () =>
        unwrap(await createHttpClient().GET("/api/v1/rating/", { params: { query: params } })),
      placeholderData: keepPreviousData,
    }),
  leaders: (scope: LeadersScope, period: RatingPeriod) =>
    infiniteQueryOptions({
      queryKey: ["rating", "leaders", scope, period] as const,
      queryFn: async ({ pageParam }) =>
        unwrap(
          await createHttpClient().GET("/api/v1/rating/leaders/", {
            params: { query: { scope, period, page: pageParam, page_size: LEADERS_PAGE_SIZE } },
          }),
        ),
      initialPageParam: 1,
      getNextPageParam: nextLeadersPage,
      select: mergeLeaders,
      placeholderData: keepPreviousData,
    }),
};

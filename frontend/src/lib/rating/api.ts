import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";
import type { components, operations } from "@/lib/api/schema";

export type Rating = components["schemas"]["Rating"];
export type RatingRow = components["schemas"]["RatingRow"];
export type RatingParams = NonNullable<operations["rating"]["parameters"]["query"]>;
export type Leaders = components["schemas"]["Leaders"];
export type LeaderRow = components["schemas"]["LeaderRow"];
export type LeadersScope = components["schemas"]["LeadersScopeEnum"];
export type RatingPeriod = components["schemas"]["PeriodEnum"];

export const ratingQueries = {
  list: (params: RatingParams) =>
    queryOptions({
      queryKey: ["rating", params] as const,
      queryFn: async () =>
        unwrap(await createHttpClient().GET("/api/v1/rating/", { params: { query: params } })),
      placeholderData: keepPreviousData,
    }),
  leaders: (scope: LeadersScope, period: RatingPeriod) =>
    queryOptions({
      queryKey: ["rating", "leaders", scope, period] as const,
      queryFn: async () =>
        unwrap(
          await createHttpClient().GET("/api/v1/rating/leaders/", {
            params: { query: { scope, period } },
          }),
        ),
      placeholderData: keepPreviousData,
    }),
};

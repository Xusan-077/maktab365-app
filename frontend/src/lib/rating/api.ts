import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";
import type { components, operations } from "@/lib/api/schema";

export type Rating = components["schemas"]["Rating"];
export type RatingRow = components["schemas"]["RatingRow"];
export type RatingParams = NonNullable<operations["rating"]["parameters"]["query"]>;

export const ratingQueries = {
  list: (params: RatingParams) =>
    queryOptions({
      queryKey: ["rating", params] as const,
      queryFn: async () =>
        unwrap(await createHttpClient().GET("/api/v1/rating/", { params: { query: params } })),
      placeholderData: keepPreviousData,
    }),
};

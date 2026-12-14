import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";

export const schoolQueries = {
  regions: () =>
    queryOptions({
      queryKey: ["schools", "regions"] as const,
      queryFn: async () => unwrap(await createHttpClient().GET("/api/v1/regions/")),
      staleTime: Infinity,
    }),
  district: (code: number) =>
    queryOptions({
      queryKey: ["schools", "district", code] as const,
      queryFn: async () =>
        unwrap(
          await createHttpClient().GET("/api/v1/districts/{code}/schools/", {
            params: { path: { code } },
          }),
        ),
    }),
};

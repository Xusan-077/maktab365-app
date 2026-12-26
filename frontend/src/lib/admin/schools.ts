import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { createHttpClient, toApiError, unwrap } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import { ADMIN_ROOT_KEY } from "./queries";

export type AdminSchool = components["schemas"]["AdminSchool"];
export type PendingSchool = components["schemas"]["PendingSchool"];

/** Ro'yxatda yo'q raqam: tasdiqlash yoki rad etish. */
export type PendingKey = { district: number; number: number };

export interface SchoolListParams {
  page: number;
  search?: string;
  region?: number;
  district?: number;
}

const KEY = [...ADMIN_ROOT_KEY, "schools"] as const;

export const adminSchoolsApi = {
  async create(body: PendingKey & { name?: string }) {
    return unwrap(await createHttpClient().POST("/api/v1/admin/schools/", { body }));
  },

  async remove(id: string): Promise<void> {
    const result = await createHttpClient().DELETE("/api/v1/admin/schools/{id}/", {
      params: { path: { id } },
    });
    if (result.response.status >= 400) throw toApiError(result.response, result.error);
  },

  async importText(body: { text: string; district?: number; dry_run: boolean }) {
    return unwrap(await createHttpClient().POST("/api/v1/admin/schools/import/", { body }));
  },

  async approve(body: PendingKey) {
    return unwrap(
      await createHttpClient().POST("/api/v1/admin/schools/pending/approve/", { body }),
    );
  },

  async reject(body: PendingKey) {
    return unwrap(await createHttpClient().POST("/api/v1/admin/schools/pending/reject/", { body }));
  },
};

export const adminSchoolQueries = {
  root: KEY,
  list: (params: SchoolListParams) =>
    queryOptions({
      queryKey: [...KEY, "list", params] as const,
      queryFn: async () =>
        unwrap(
          await createHttpClient().GET("/api/v1/admin/schools/", {
            params: { query: { ...params, ordering: "-students" } },
          }),
        ),
      placeholderData: keepPreviousData,
    }),
  pending: () =>
    queryOptions({
      queryKey: [...KEY, "pending"] as const,
      queryFn: async () => unwrap(await createHttpClient().GET("/api/v1/admin/schools/pending/")),
    }),
};

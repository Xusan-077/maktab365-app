import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import type { DeckExport, DeckImportPreview, PresentationAdmin, SampleSubject } from "./editor";
import type { PresentationTheme } from "./types";

type Schemas = components["schemas"];
export type PresentationCreateInput = Schemas["PresentationCreateRequest"];
export type PresentationPatch = Schemas["PatchedPresentationUpdateRequest"];

export interface PresentationListParams {
  q?: string;
  status?: "draft" | "published";
  subject?: PresentationTheme;
}

/** Admin prezentatsiyalar API'si (`/api/v1/admin/presentations/`): editor+admin, o'chirish/yashirish — admin. */
export class PresentationsAdminApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(params: PresentationListParams = {}): Promise<PresentationAdmin[]> {
    const query = Object.fromEntries(Object.entries(params).filter(([, value]) => value));
    return unwrap(await this.client.GET("/api/v1/admin/presentations/", { params: { query } }));
  }

  async get(id: string): Promise<PresentationAdmin> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/{id}/", { params: { path: { id } } }),
    );
  }

  async create(input: PresentationCreateInput): Promise<PresentationAdmin> {
    return unwrap(await this.client.POST("/api/v1/admin/presentations/", { body: input }));
  }

  async update(id: string, patch: PresentationPatch): Promise<PresentationAdmin> {
    return unwrap(
      await this.client.PATCH("/api/v1/admin/presentations/{id}/", {
        params: { path: { id } },
        body: patch,
      }),
    );
  }

  async remove(id: string): Promise<void> {
    // 204 — tanasiz: `unwrap` faqat xato bo'lsa chaqiriladi (AdminApi.assertDeleted bilan bir xil).
    const result: { error?: unknown; response: Response } = await this.client.DELETE(
      "/api/v1/admin/presentations/{id}/",
      { params: { path: { id } } },
    );
    if (result.error !== undefined) unwrap({ error: result.error, response: result.response });
  }

  async publish(id: string): Promise<PresentationAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/publish/", {
        params: { path: { id } },
      }),
    );
  }

  async unpublish(id: string): Promise<PresentationAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/unpublish/", {
        params: { path: { id } },
      }),
    );
  }

  /** Tekshiruv (nashr qoidalari bilan); hech narsa saqlanmaydi. */
  async importPreview(deck: unknown): Promise<DeckImportPreview> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/import/", { body: { deck } }),
    );
  }

  async sample(subject: SampleSubject): Promise<DeckExport> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/samples/{subject}/", {
        params: { path: { subject } },
      }),
    );
  }
}

let instance: PresentationsAdminApi | undefined;

export function getPresentationsAdminApi(): PresentationsAdminApi {
  instance ??= new PresentationsAdminApi();
  return instance;
}

/** `admin` ildizi ostida: admin yozuvlaridan keyingi umumiy invalidatsiya ularni ham yangilaydi. */
export const adminPresentationKeys = {
  all: () => [...ADMIN_ROOT_KEY, "presentations"] as const,
  list: (params: PresentationListParams) =>
    [...ADMIN_ROOT_KEY, "presentations", "list", params] as const,
  detail: (id: string) => [...ADMIN_ROOT_KEY, "presentations", "detail", id] as const,
};

export const adminPresentationQueries = {
  list: (params: PresentationListParams) =>
    queryOptions({
      queryKey: adminPresentationKeys.list(params),
      queryFn: () => getPresentationsAdminApi().list(params),
      placeholderData: (previous) => previous,
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: adminPresentationKeys.detail(id),
      queryFn: () => getPresentationsAdminApi().get(id),
    }),
};

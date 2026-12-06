import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import { ADMIN_ROOT_KEY } from "@/lib/admin/queries";
import type { DeckExport, DeckImportPreview, PresentationAdmin, SampleSubject } from "./editor";
import type { PresentationTheme } from "./types";

type Schemas = components["schemas"];
type PdfUploadPlan = Schemas["PdfUploadPlan"];
type PdfUploadPart = Schemas["PdfUploadPartRequest"];
export type PresentationCreateInput = Schemas["PresentationCreateRequest"];
export type PresentationPatch = Schemas["PatchedPresentationUpdateRequest"];

export interface PresentationListParams {
  q?: string;
  status?: "draft" | "published";
  /** Tema kaliti (math|bio|…), kitob fani emas. */
  subject?: PresentationTheme;
  grade?: number;
  /** Kitob fanining slug'i. */
  book_subject?: string;
  book?: string;
  /** 1 dan; sahifa hajmi `PRESENTATIONS_PAGE_SIZE`. */
  page?: number;
}

export const PRESENTATIONS_PAGE_SIZE = 20;
export type PresentationPage = Schemas["PaginatedPresentationAdminList"];

/** Admin prezentatsiyalar API'si (`/api/v1/admin/presentations/`): editor+admin, o'chirish/yashirish — admin. */
export class PresentationsAdminApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  /** Sahifalangan ro'yxat (`{count, results}`), oxirgi o'zgargan birinchi. */
  async list(
    params: PresentationListParams = {},
    pageSize = PRESENTATIONS_PAGE_SIZE,
  ): Promise<PresentationPage> {
    const query = {
      ...(params.q && { q: params.q }),
      ...(params.status && { status: params.status }),
      ...(params.subject && { subject: params.subject }),
      ...(params.grade && { grade: params.grade }),
      ...(params.book_subject && { book_subject: params.book_subject }),
      ...(params.book && { book: params.book }),
      page: params.page ?? 1,
      page_size: pageSize,
    };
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

  /** HTML manba: tayyor taqdimot fayli va ixtiyoriy muqova (eskisi almashtiriladi). */
  async uploadHtml(id: string, file: File, cover?: File | null): Promise<PresentationAdmin> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/html/", {
      params: { path: { id } },
      body: { file: "" },
      // multipart: Content-Type'ni brauzer chegara (boundary) bilan o'zi qo'yadi.
      bodySerializer: () => {
        const form = new FormData();
        form.set("file", file);
        if (cover) form.set("cover", cover);
        return form;
      },
    });
    return unwrap(result);
  }

  /**
   * PDF manba (darsliklar kabi, `lib/admin/pdf-upload.ts` `uploadPdf` bilan): `direct` — R2/S3 ga
   * bo'laklab imzolangan URL'larga PUT, `proxy` — lokal dev'da BFF orqali `pdfProxyUrl` ga.
   */
  async initPdfUpload(
    id: string,
    file: { name: string; size: number; type: string },
  ): Promise<PdfUploadPlan> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-init/", {
      params: { path: { id } },
      body: { filename: file.name, size: file.size, content_type: file.type },
    });
    return unwrap(result);
  }

  async completePdfUpload(id: string, parts: PdfUploadPart[]): Promise<PresentationAdmin> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-complete/", {
      params: { path: { id } },
      body: { parts },
    });
    return unwrap(result);
  }

  async abortPdfUpload(id: string): Promise<void> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-abort/", {
      params: { path: { id } },
    });
    if (result.error) unwrap(result);
  }

  /** PDF sahifalarini rasmga qayta aylantirish (xato bo'lsa yoki eski taqdimot uchun). */
  /**
   * PDF 1-sahifasidan avtomatik muqova: admin brauzeri uni pdf.js bilan chizib yuboradi (server
   * rasm tayyorlamaydi). Admin muqovasi (`uploadCover`) baribir ustun.
   */
  async uploadPageCover(id: string, cover: File): Promise<PresentationAdmin> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/page-cover/", {
      params: { path: { id } },
      body: { cover: "" },
      bodySerializer: () => {
        const form = new FormData();
        form.set("cover", cover);
        return form;
      },
    });
    return unwrap(result);
  }

  /** Admin muqovasi (screen): katalog kartasida PDF 1-sahifasi o'rniga. */
  async uploadCover(id: string, cover: File): Promise<PresentationAdmin> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/cover/", {
      params: { path: { id } },
      body: { cover: "" },
      bodySerializer: () => {
        const form = new FormData();
        form.set("cover", cover);
        return form;
      },
    });
    return unwrap(result);
  }

  /** Admin muqovasini olib tashlash: PDF'da 1-sahifa muqovasi qaytadi. */
  async removeCover(id: string): Promise<PresentationAdmin> {
    return unwrap(
      await this.client.DELETE("/api/v1/admin/presentations/{id}/cover/", {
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

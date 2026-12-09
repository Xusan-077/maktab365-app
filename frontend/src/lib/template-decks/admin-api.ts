import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import { BFF_PREFIX } from "@/lib/auth/config";
import type { components } from "@/lib/api/schema";
import {
  toPayload as backgroundsPayload,
  type SlideBackgrounds,
} from "@/lib/presentations/slide-renderer/background";
import type { SlideLayouts } from "@/lib/presentations/slide-renderer/layout";
import type {
  DeckAdmin,
  DeckAdminPage,
  DeckCreateInput,
  DeckDashboard,
  DeckDashboardPeriod,
  DeckFileKind,
  DeckPatch,
  DeckSource,
  DeckStatus,
  DeckPreview,
  DeckValidateResult,
  PptxTemplate,
  SlideTypes,
  TemplateDesignPatch,
  TemplateHtmlTheme,
  TemplateThemePreviewPatch,
} from "./types";

type Schemas = components["schemas"];
type PdfUploadPlan = Schemas["PdfUploadPlan"];
type PdfUploadPart = Schemas["PdfUploadPartRequest"];

export const ADMIN_DECKS_PAGE_SIZE = 20;

export interface AdminDeckListParams {
  q?: string;
  grade?: number;
  subject?: string;
  source?: DeckSource;
  status?: DeckStatus;
  /** Darslik id'si: shu kitob mavzularidagi taqdimotlar. */
  book?: string;
  page?: number;
  /** Sahifa hajmi (≤ 100); default `ADMIN_DECKS_PAGE_SIZE`. */
  pageSize?: number;
}

/** Admin taqdimotlar API'si (`/api/v1/admin/presentations/`): editor+admin, yashirish/o'chirish — admin. */
export class TemplateDecksAdminApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(params: AdminDeckListParams = {}): Promise<DeckAdminPage> {
    const query = {
      ...(params.q && { q: params.q }),
      ...(params.grade && { grade: params.grade }),
      ...(params.subject && { subject: params.subject }),
      ...(params.source && { source: params.source }),
      ...(params.status && { status: params.status }),
      ...(params.book && { book: params.book }),
      page: params.page ?? 1,
      page_size: params.pageSize ?? ADMIN_DECKS_PAGE_SIZE,
    };
    return unwrap(await this.client.GET("/api/v1/admin/presentations/", { params: { query } }));
  }

  async get(id: string): Promise<DeckAdmin> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/{id}/", { params: { path: { id } } }),
    );
  }

  /**
   * Saqlamasdan tekshirish; xatolar `valid: false` javobida (200). `templateId` — shablon turi
   * qoidalarni tanlaydi (eski 8 type yoki yangi type'lar).
   */
  async validate(deck: unknown, templateId?: string): Promise<DeckValidateResult> {
    const body = templateId ? { deck, pptx_template: templateId } : { deck };
    return unwrap(await this.client.POST("/api/v1/admin/presentations/validate/", { body }));
  }

  /** Yangi tizim type'lari: namuna JSON va maydon chegaralari. */
  async slideTypes(): Promise<SlideTypes> {
    return unwrap(await this.client.GET("/api/v1/admin/presentations/slide-types/"));
  }

  /** Saqlamasdan ko'rish: JSON + shablon → PDF va PPTX (fonda bo'lsa `queued`). */
  async createPreview(input: {
    deck: unknown;
    templateId: string;
    topic?: string;
  }): Promise<DeckPreview> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/preview/", {
        body: { deck: input.deck, pptx_template: input.templateId, topic: input.topic ?? "" },
      }),
    );
  }

  async getPreview(id: string): Promise<DeckPreview> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/preview/{id}/", {
        params: { path: { id } },
      }),
    );
  }

  async create(input: DeckCreateInput): Promise<DeckAdmin> {
    return unwrap(await this.client.POST("/api/v1/admin/presentations/", { body: input }));
  }

  async update(id: string, patch: DeckPatch): Promise<DeckAdmin> {
    return unwrap(
      await this.client.PATCH("/api/v1/admin/presentations/{id}/", {
        params: { path: { id } },
        body: patch,
      }),
    );
  }

  async remove(id: string): Promise<void> {
    const result: { error?: unknown; response: Response } = await this.client.DELETE(
      "/api/v1/admin/presentations/{id}/",
      { params: { path: { id } } },
    );
    if (result.error !== undefined) unwrap({ error: result.error, response: result.response });
  }

  async publish(id: string): Promise<DeckAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/publish/", {
        params: { path: { id } },
      }),
    );
  }

  async unpublish(id: string): Promise<DeckAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/unpublish/", {
        params: { path: { id } },
      }),
    );
  }

  /** PDF yuklash (`lib/admin/pdf-upload.ts` `uploadPdf` bilan): init → bo'laklar → complete. */
  async initPdfUpload(
    id: string,
    file: { name: string; size: number; type: string },
  ): Promise<PdfUploadPlan> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-init/", {
        params: { path: { id } },
        body: { filename: file.name, size: file.size, content_type: file.type },
      }),
    );
  }

  async completePdfUpload(id: string, parts: PdfUploadPart[]): Promise<DeckAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-complete/", {
        params: { path: { id } },
        body: { parts },
      }),
    );
  }

  async abortPdfUpload(id: string): Promise<void> {
    const result = await this.client.POST("/api/v1/admin/presentations/{id}/pdf/upload-abort/", {
      params: { path: { id } },
    });
    if (result.error) unwrap(result);
  }

  /** Yuklab olish havolasi (R2'da `attachment` bilan imzolangan, fayl nomi bilan). */
  async download(id: string, kind: DeckFileKind): Promise<{ url: string; filename: string }> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/{id}/download/", {
        params: { path: { id }, query: { kind } },
      }),
    );
  }

  /** «Analitika» tabi: kontent holati, ochilishlar, qamrov. */
  async dashboard(days: DeckDashboardPeriod): Promise<DeckDashboard> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/dashboard/", {
        params: { query: { days } },
      }),
    );
  }

  /** PPTX shablonli taqdimotni qayta tayyorlash (xato bo'lganda). */
  async render(id: string): Promise<DeckAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/render/", {
        params: { path: { id } },
      }),
    );
  }

  async listTemplates(): Promise<PptxTemplate[]> {
    return unwrap(
      await this.client.GET("/api/v1/admin/presentations/templates/"),
    ) as PptxTemplate[];
  }

  /** PPTX shablon yuklash; tekshiruv xatolari `ApiError.details.file` da (`layout_missing:…`). */
  async uploadTemplate(input: TemplateUploadInput): Promise<PptxTemplate> {
    return (await this.postTemplate(input)) as PptxTemplate;
  }

  private async postTemplate(input: TemplateUploadInput) {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/templates/", {
        body: { name: input.name, subject: input.subject, file: "" },
        bodySerializer: () => {
          const form = new FormData();
          form.set("name", input.name);
          form.set("subject", input.subject);
          form.set("file", input.file);
          if (input.layoutFrom) form.set("layout_from", input.layoutFrom);
          return form;
        },
      }),
    );
  }

  /** Shablonni asosiy slayd maketi qilish (boshqasidan olinadi) yoki belgini olib tashlash. */
  async setBaseLayout(id: string, isBase: boolean): Promise<PptxTemplate> {
    return unwrap(
      await this.client.PUT("/api/v1/admin/presentations/templates/{id}/base/", {
        params: { path: { id } },
        body: { is_base_layout: isBase },
      }),
    ) as PptxTemplate;
  }

  /** Shablondagi hamma taqdimotni shablonning joriy maketi/dizayni bo'yicha qayta tayyorlash. */
  async rerenderTemplateDecks(id: string): Promise<{ queued: number }> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/templates/{id}/rerender-decks/", {
        params: { path: { id } },
      }),
    ) as { queued: number };
  }

  /** Maketni qaytadan avtomatik to'ldirish (joriy maket ustiga yoziladi). */
  async autofillLayouts(id: string, source?: string): Promise<PptxTemplate> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/templates/{id}/autofill-layouts/", {
        params: { path: { id } },
        body: source ? { source } : {},
      }),
    ) as PptxTemplate;
  }

  /** Shablon nomini o'zgartirish (har qanday turdagi shablonda). */
  async renameTemplate(id: string, name: string): Promise<PptxTemplate> {
    return unwrap(
      await this.client.PATCH("/api/v1/admin/presentations/templates/{id}/", {
        params: { path: { id } },
        body: { name },
      }),
    ) as PptxTemplate;
  }

  /** Yangi tizim shabloni sozlamasi (xavfsiz hudud, matn ohangi, fon slaydlari, rang). */
  async updateTemplateDesign(id: string, patch: TemplateDesignPatch): Promise<PptxTemplate> {
    return unwrap(
      await this.client.PATCH("/api/v1/admin/presentations/templates/{id}/", {
        params: { path: { id } },
        body: patch,
      }),
    ) as PptxTemplate;
  }

  /**
   * HTML slayd maketi va tur fonlarini bitta so'rovda to'liq almashtirish (`{}` — standartga
   * qaytarish). `backgrounds` berilmasa fonlar o'zgarmaydi.
   */
  async saveTemplateLayouts(
    id: string,
    layouts: SlideLayouts,
    backgrounds?: SlideBackgrounds,
  ): Promise<{ layouts: SlideLayouts; backgrounds: SlideBackgrounds }> {
    const result = unwrap(
      await this.client.PUT("/api/v1/admin/presentations/templates/{id}/layouts/", {
        params: { path: { id } },
        body: {
          slide_layouts: layouts,
          ...(backgrounds ? { slide_backgrounds: backgroundsPayload(backgrounds) } : {}),
        },
      }),
    ) as { slide_layouts?: unknown; slide_backgrounds?: unknown };
    return {
      layouts: (result.slide_layouts ?? {}) as SlideLayouts,
      backgrounds: (result.slide_backgrounds ?? {}) as SlideBackgrounds,
    };
  }

  /** Shablon ko'rigi: o'zgarish bilan HTML temasi, saqlanmaydi (409 `theme_pending`). */
  async previewTemplateTheme(
    id: string,
    patch: TemplateThemePreviewPatch,
    signal?: AbortSignal,
  ): Promise<TemplateHtmlTheme> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/templates/{id}/theme-preview/", {
        params: { path: { id } },
        body: patch,
        signal,
      }),
    );
  }

  async removeTemplate(id: string): Promise<void> {
    const result: { error?: unknown; response: Response } = await this.client.DELETE(
      "/api/v1/admin/presentations/templates/{id}/",
      { params: { path: { id } } },
    );
    if (result.error !== undefined) unwrap({ error: result.error, response: result.response });
  }

  /** PDF 1-sahifasidan muqova: brauzer chizib yuboradi (ixtiyoriy). */
  async uploadPageCover(id: string, cover: File): Promise<DeckAdmin> {
    return unwrap(
      await this.client.POST("/api/v1/admin/presentations/{id}/page-cover/", {
        params: { path: { id } },
        body: { cover: "" },
        bodySerializer: () => {
          const form = new FormData();
          form.set("cover", cover);
          return form;
        },
      }),
    );
  }
}

/** Namuna PPTX shablon (BFF orqali, cookie bilan): oddiy havola sifatida yuklab olinadi. */
export interface TemplateUploadInput {
  name: string;
  subject: string;
  file: File;
  /** Maket manbasi: bo'sh — asosiy shablon, `none` — standart maket, aks holda shablon id'si. */
  layoutFrom?: string;
}

export const PPTX_SAMPLE_URL = `${BFF_PREFIX}/api/v1/admin/presentations/templates/sample`;

let instance: TemplateDecksAdminApi | undefined;

export function getTemplateDecksAdminApi(): TemplateDecksAdminApi {
  instance ??= new TemplateDecksAdminApi();
  return instance;
}

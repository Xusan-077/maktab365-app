import { createHttpClient, unwrap, type HttpClient } from "@/lib/api/http-client";
import { ApiError } from "@/lib/api/types";
import type { Presentation, PresentationProgress, PresentationProgressWrite } from "./types";

/** Prezentatsiyalar API'si (brauzerda BFF orqali; mavzu prezentatsiyasi mehmonga ham ochiq). */
export class PresentationsApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  /** Mavzuda prezentatsiya yo'q (yoki nashr qilinmagan) — `null`. */
  async topicPresentation(chapterId: string): Promise<Presentation | null> {
    const result = await this.client.GET("/api/v1/topics/{chapter_id}/presentation/", {
      params: { path: { chapter_id: chapterId } },
    });
    try {
      return unwrap(result);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }

  /** Kirgan foydalanuvchi; yozuv hali yo'q — `null`. */
  async progress(presentationId: string): Promise<PresentationProgress | null> {
    const result = await this.client.GET("/api/v1/me/presentation-progress/{presentation_id}/", {
      params: { path: { presentation_id: presentationId } },
    });
    try {
      return unwrap(result);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  }

  async saveProgress(
    presentationId: string,
    body: PresentationProgressWrite,
  ): Promise<PresentationProgress> {
    const result = await this.client.PUT("/api/v1/me/presentation-progress/{presentation_id}/", {
      params: { path: { presentation_id: presentationId } },
      body,
    });
    return unwrap(result);
  }
}

let instance: PresentationsApi | undefined;

export function getPresentationsApi(): PresentationsApi {
  instance ??= new PresentationsApi();
  return instance;
}

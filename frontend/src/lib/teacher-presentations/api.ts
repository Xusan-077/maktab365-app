import { createHttpClient, toApiError, unwrap, type HttpClient } from "@/lib/api/http-client";
import { BFF_PREFIX } from "@/lib/auth/config";
import type { PdfUploadPart, PdfUploadPlan, TeacherPresentation } from "./types";

/** Lokal (dev) `proxy` rejimi: PDF backend orqali (BFF) yuboriladi; oxirgi `/` siz. */
export const teacherPresentationProxyUrl = (id: string) =>
  `${BFF_PREFIX}/api/v1/teacher-presentations/${id}/upload`;

/** Ustozning shaxsiy taqdimotlari API'i (brauzerda BFF orqali; faqat `teacher` roli). */
export class TeacherPresentationsApi {
  constructor(private readonly client: HttpClient = createHttpClient()) {}

  async list(): Promise<TeacherPresentation[]> {
    return unwrap(await this.client.GET("/api/v1/teacher-presentations/"));
  }

  async get(id: string): Promise<TeacherPresentation> {
    return unwrap(
      await this.client.GET("/api/v1/teacher-presentations/{id}/", { params: { path: { id } } }),
    );
  }

  async create(title: string): Promise<TeacherPresentation> {
    return unwrap(await this.client.POST("/api/v1/teacher-presentations/", { body: { title } }));
  }

  async rename(id: string, title: string): Promise<TeacherPresentation> {
    const result = await this.client.PATCH("/api/v1/teacher-presentations/{id}/", {
      params: { path: { id } },
      body: { title },
    });
    return unwrap(result);
  }

  async remove(id: string): Promise<void> {
    const result = await this.client.DELETE("/api/v1/teacher-presentations/{id}/", {
      params: { path: { id } },
    });
    if (!result.response.ok) {
      throw toApiError(result.response, (result as { error?: unknown }).error);
    }
  }

  async initUpload(
    id: string,
    file: { name: string; size: number; type: string },
  ): Promise<PdfUploadPlan> {
    const result = await this.client.POST("/api/v1/teacher-presentations/{id}/upload-init/", {
      params: { path: { id } },
      body: { filename: file.name, size: file.size, content_type: file.type },
    });
    return unwrap(result);
  }

  async completeUpload(id: string, parts: PdfUploadPart[]): Promise<TeacherPresentation> {
    const result = await this.client.POST("/api/v1/teacher-presentations/{id}/upload-complete/", {
      params: { path: { id } },
      body: { parts },
    });
    return unwrap(result);
  }

  async abortUpload(id: string): Promise<void> {
    await this.client.POST("/api/v1/teacher-presentations/{id}/upload-abort/", {
      params: { path: { id } },
    });
  }
}

let instance: TeacherPresentationsApi | undefined;

export function getTeacherPresentationsApi(): TeacherPresentationsApi {
  instance ??= new TeacherPresentationsApi();
  return instance;
}

import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type TeacherPresentation = Schemas["TeacherPresentation"];
export type PdfUploadPlan = Schemas["PdfUploadPlan"];
export type PdfUploadPart = Schemas["PdfUploadPartRequest"];

export const TEACHER_PRESENTATION_LIMITS = {
  title: 200,
  /** Backend `ADMIN_UPLOAD_MAX_PDF_BYTES` standarti bilan bir xil (50 MB); aniq chegarani server tekshiradi. */
  maxBytes: 50 * 1024 * 1024,
} as const;

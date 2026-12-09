import { ApiError } from "@/lib/api/types";

/** Yuklash xatosi → `teacherPresentations.upload.errors.*` kaliti. */
export function uploadErrorKey(error: unknown): string {
  if (error instanceof ApiError) {
    const details = JSON.stringify(error.details ?? "");
    if (error.code === "file_too_large" || error.status === 413) return "tooLarge";
    if (error.code === "unsupported_type" || error.status === 415) return "notPdf";
    if (details.includes("pdf_encrypted")) return "encrypted";
    if (details.includes("invalid_pdf")) return "invalid";
    if (error.code === "presentations_limit") return "limit";
    if (error.status === 0) return "network";
  }
  return "failed";
}

import type { components } from "@/lib/api/schema";

/** Darslik turi: kitob yoki daftar (backend `PdfBookKindEnum`). */
export type BookKind = components["schemas"]["PdfBookKindEnum"];
export const BOOK_KINDS: readonly BookKind[] = ["book", "notebook"];

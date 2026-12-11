import type { Presentation } from "./types";

/**
 * Pleer ko'rsata oladimi: kod shablonida — slaydlar, PDF/JSON — `pdf_url`, HTML — `html_url`.
 * (`slides` faqat kod shablonida to'ladi, boshqa manbalarda doim bo'sh — `DeckPlayer` bilan bir xil.)
 */
export function isPlayable(presentation: Presentation): boolean {
  switch (presentation.source) {
    case "template":
      return presentation.slides.length > 0;
    case "pdf":
    case "json":
      return Boolean(presentation.pdf_url);
    case "html":
      return Boolean(presentation.html_url);
    default:
      return false;
  }
}

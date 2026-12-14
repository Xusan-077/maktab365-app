import type { DeckAdmin } from "@/lib/template-decks/types";
import { deckPath, presentationPath } from "@/lib/utils/routes";

/** Saytdagi manzil: darslik mavzusi — pleer, erkin mavzu — `/presentation/<id>`. */
export const deckSiteHref = (deck: DeckAdmin) =>
  deck.book && deck.chapter_id ? presentationPath(deck.book, deck.chapter_id) : deckPath(deck.id);

export const isRendering = (deck: DeckAdmin) =>
  deck.render_status === "queued" || deck.render_status === "processing";

/** Ko'rinadigan PDF yo'q (PDF manba fayli yuklanmagan yoki PPTX'dan hali tayyorlanmagan). */
export const deckFileMissing = (deck: DeckAdmin) =>
  (deck.source === "pdf" && deck.slide_count === 0) ||
  (Boolean(deck.pptx_template) && !deck.pdf_url);

/** Formada tahrirlanadigan turlar (PPTX shablonli va PDF); eski `template`/`html` — yo'q. */
export const isEditableDeck = (deck: DeckAdmin) => deck.source === "json" || deck.source === "pdf";

/** Ro'yxat nishoni: «PPTX» | «PDF» | «HTML» | «JSON» (texnik belgi, tarjima qilinmaydi). */
export const deckBadge = (deck: DeckAdmin) =>
  deck.pptx_template
    ? "PPTX"
    : ({ json: "JSON", pdf: "PDF", template: "JSON", html: "HTML" } as const)[deck.source];

import { SPLIT_ITEMS, SPLIT_ROWS, type DeckSlide } from "./schema";

/** Ekranda ko'rinadigan bitta sahifa: slayd (yoki uning bo'lagi) + "(1/2)" belgisi. */
export interface DeckPage {
  /** Asl slayd tartib raqami (0 dan). */
  slideIndex: number;
  slide: DeckSlide;
  /** Bo'lingan slaydda: 1 dan boshlanadigan bo'lak va jami; aks holda `null`. */
  part: { index: number; total: number } | null;
  /** Bo'lingan sahifada oldingi sahifalardagi band/qator soni (raqamlash davom etadi). */
  offset: number;
}

const chunk = <T>(list: T[], size: number): T[][] => {
  const parts: T[][] = [];
  for (let at = 0; at < list.length; at += size) parts.push(list.slice(at, at + size));
  return parts;
};

/**
 * points/plan/summary — 4 tadan ortiq band, table — 6 qatordan ortiq bo'lsa keyingi sahifaga
 * o'tadi. Bandlar teng bo'linadi (7 → 4+3, 5 → 3+2), yetim qator qolmasin.
 */
function splitSlide(slide: DeckSlide): DeckSlide[] {
  switch (slide.type) {
    case "points":
    case "plan":
    case "summary": {
      if (slide.items.length <= SPLIT_ITEMS) return [slide];
      const size = Math.ceil(slide.items.length / Math.ceil(slide.items.length / SPLIT_ITEMS));
      return chunk(slide.items, size).map((items) => ({ ...slide, items }));
    }
    case "table": {
      if (slide.rows.length <= SPLIT_ROWS) return [slide];
      const size = Math.ceil(slide.rows.length / Math.ceil(slide.rows.length / SPLIT_ROWS));
      return chunk(slide.rows, size).map((rows) => ({ ...slide, rows }));
    }
    default:
      return [slide];
  }
}

export function paginateDeck(slides: DeckSlide[]): DeckPage[] {
  return slides.flatMap((slide, slideIndex) => {
    const parts = splitSlide(slide);
    let offset = 0;
    return parts.map((part, index) => {
      const page: DeckPage = {
        slideIndex,
        slide: part,
        part: parts.length > 1 ? { index: index + 1, total: parts.length } : null,
        offset,
      };
      offset += part.type === "table" ? part.rows.length : "items" in part ? part.items.length : 0;
      return page;
    });
  });
}

/** Sarlavhaga qo'shiladigan " (1/2)" (bo'linmagan slaydda bo'sh). */
export const partSuffix = (part: DeckPage["part"]) =>
  part ? ` (${part.index}/${part.total})` : "";

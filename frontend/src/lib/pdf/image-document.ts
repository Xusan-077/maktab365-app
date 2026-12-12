/**
 * Serverda tayyorlangan bet rasmlari (WebP) pdf.js hujjatining o'qish oynasiga kerakli qismini
 * takrorlaydi: `numPages`, `getPage().getViewport/getTextContent`. Shu tufayli ko'rinishlar va kitob
 * ichida qidiruv PDF va rasm yo'lida bir xil ishlaydi, pdf.js yuklanmaydi.
 */
import type { PDFDocumentProxy } from "./pdfjs";

/** Rasm enlari (backend `page_render.WIDTHS`). */
export const PREVIEW_WIDTH = 480;
export const FULL_WIDTH = 1200;
/** `getViewport({ scale: 1 })` dagi bet eni: faqat nisbat muhim. */
const PAGE_UNIT = 1000;
/** A4 ga yaqin nisbat: betning nisbati noma'lum bo'lsa. */
const FALLBACK_ASPECT = 1.414;

export interface PageImages {
  base_url: string;
  /** Har betning bo'yi/eni nisbati. */
  aspects: readonly number[];
}

/** Matn bo'lagi: joylashuvi betga nisbatan 0..1, yuqori chapdan. */
export interface TextBox {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ImagePage {
  getViewport(options: { scale: number }): { width: number; height: number };
  getTextContent(): Promise<{ items: TextBox[] }>;
  cleanup(): void;
}

export interface ImageDocument {
  kind: "images";
  numPages: number;
  aspect(page: number): number;
  imageUrl(page: number, width: typeof PREVIEW_WIDTH | typeof FULL_WIDTH): string;
  textItems(page: number): Promise<TextBox[]>;
  getPage(page: number): Promise<ImagePage>;
}

/** O'qish oynasi hujjati: pdf.js yoki tayyor rasmlar. */
export type ReaderDocument = PDFDocumentProxy | ImageDocument;

export const isImageDocument = (doc: object): doc is ImageDocument =>
  "kind" in doc && doc.kind === "images";

type RawItem = [string, number, number, number, number];

export function createImageDocument(images: PageImages): ImageDocument {
  const texts = new Map<number, Promise<TextBox[]>>();
  const aspect = (page: number) => images.aspects[page - 1] ?? FALLBACK_ASPECT;

  /** Bet matni so'ralganda yuklanadi va eslab qolinadi (xato eslab qolinmaydi). */
  const textItems = (page: number) => {
    let cached = texts.get(page);
    if (!cached) {
      cached = fetch(`${images.base_url}${page}.json`)
        .then((response) => {
          if (!response.ok) throw new Error(`page_text_${response.status}`);
          return response.json() as Promise<{ items: RawItem[] }>;
        })
        .then(({ items }) => items.map(([str, x, y, w, h]) => ({ str, x, y, w, h })));
      cached.catch(() => texts.delete(page));
      texts.set(page, cached);
    }
    return cached;
  };

  return {
    kind: "images",
    numPages: images.aspects.length,
    aspect,
    imageUrl: (page, width) => `${images.base_url}${page}-${width}.webp`,
    textItems,
    getPage: async (page) => ({
      getViewport: ({ scale }) => ({
        width: PAGE_UNIT * scale,
        height: PAGE_UNIT * aspect(page) * scale,
      }),
      getTextContent: async () => ({ items: await textItems(page) }),
      cleanup: () => undefined,
    }),
  };
}

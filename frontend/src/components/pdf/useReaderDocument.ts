"use client";

import { useEffect, useMemo, useState } from "react";
import { isSavedOffline, savedPageImages } from "@/lib/offline/pdf-cache";
import { createImageDocument, type PageImages } from "@/lib/pdf/image-document";
import { useLibraryBookDocument, usePdfDocument } from "./usePdfDocument";

/** Saqlangan PDF nusxa bormi; tekshirilguncha `undefined`. */
function useSavedPdf(bookId: string, enabled: boolean) {
  const [saved, setSaved] = useState<{ id: string; value: boolean } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void isSavedOffline(bookId).then((value) => active && setSaved({ id: bookId, value }));
    return () => {
      active = false;
    };
  }, [bookId, enabled]);
  return saved?.id === bookId ? saved.value : undefined;
}

/**
 * O'qish oynasining hujjati: darslik betlari serverda tayyor bo'lsa — rasmlar (pdf.js yuklanmaydi),
 * aks holda va oflayn PDF saqlangan bo'lsa — PDF.
 */
export function useReaderDocument(
  bookId: string,
  options: {
    isLibrary: boolean;
    /** Kitob tafsiloti kelgan bo'lsa — uning `page_images` i. */
    detail: { page_images?: PageImages | null } | undefined;
    /** Server ko'rsatmasi: `false` — rasm yo'q, PDF tafsilotni kutmasdan ochiladi. */
    expectImages?: boolean;
  },
) {
  const { isLibrary, detail, expectImages } = options;
  const saved = useSavedPdf(bookId, !isLibrary);
  // Oflayn saqlangan rasmlar tarmoqdagidan ustun (oflayn PDF bilan bir xil qoida).
  const stored = useMemo(() => (isLibrary ? null : savedPageImages(bookId)), [bookId, isLibrary]);
  const images = stored ?? detail?.page_images ?? null;
  const usePdf =
    !isLibrary &&
    saved !== undefined &&
    (saved || (!stored && (expectImages === false || (detail !== undefined && !images))));
  const useImages =
    !isLibrary && saved === false && images !== null && (stored !== null || expectImages !== false);

  const textbook = usePdfDocument(bookId, usePdf);
  const library = useLibraryBookDocument(bookId, isLibrary);
  const imageDocument = useMemo(
    () => (useImages && images ? createImageDocument(images) : null),
    [useImages, images],
  );

  if (isLibrary) return library;
  if (imageDocument) {
    return { doc: imageDocument, loading: false, error: null, reload: () => undefined };
  }
  if (usePdf) return textbook;
  return { doc: null, loading: true, error: null, reload: () => undefined };
}

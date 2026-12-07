"use client";

import { useEffect } from "react";
import { getPresentationCatalogApi } from "@/lib/presentations/catalog-api";
import { firstTime } from "./useBookStats";

/**
 * Anonim statistika: taqdimot ochildi (admin «Analitika» uchun). Bir sessiyada bir marta, faqat
 * son yuboriladi; server yashirin taqdimotni hisoblamaydi, xato ko'rishga ta'sir qilmaydi.
 */
export function usePresentationStats(id: string | undefined) {
  useEffect(() => {
    if (id && firstTime(`m365-stat:deck:${id}:open`)) {
      void getPresentationCatalogApi()
        .recordOpen(id)
        .catch(() => undefined);
    }
  }, [id]);
}

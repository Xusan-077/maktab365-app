"use client";

import { useEffect, useMemo } from "react";
import { allTopics, buildMap, newlyCompleted } from "@/lib/book-map/map";
import type { TocChapter } from "@/lib/pdf/toc";
import { useTopicProgressStore } from "@/stores/topic-progress.store";
import { useTopicProgress } from "./useTopicProgress";

/** Bet ekranda kamida shuncha tursa "o'qilgan": tez varaqlash hisoblanmaydi. */
export const PAGE_DWELL_MS = 2000;

interface Options {
  bookId: string;
  chapters: readonly TocChapter[];
  pageCount: number;
  /** Ekrandagi birinchi bet (`null` — hali aniq emas). */
  page: number | null;
  /** Ikki betli yoyma. */
  spread: boolean;
  enabled: boolean;
}

/** O'qish oynasi: o'qilgan betlarni yig'adi va to'liq o'qilgan mavzuni tugatilgan deb yozadi. */
export function useTopicCompletion({
  bookId,
  chapters,
  pageCount,
  page,
  spread,
  enabled,
}: Options) {
  useTopicProgress(bookId, { enabled });
  const topics = useMemo(() => allTopics(buildMap(chapters, pageCount, "")), [chapters, pageCount]);

  useEffect(() => {
    if (!enabled || page === null || topics.length === 0) return;
    const visible = spread && page < pageCount ? [page, page + 1] : [page];
    const timer = setTimeout(() => {
      if (document.visibilityState !== "visible") return;
      const store = useTopicProgressStore.getState();
      store.see(bookId, visible);
      const seen = new Set(useTopicProgressStore.getState().seen[bookId]);
      const completed = newlyCompleted(topics, seen, visible);
      if (completed.length > 0) store.complete(bookId, completed);
    }, PAGE_DWELL_MS);
    return () => clearTimeout(timer);
  }, [enabled, bookId, page, spread, pageCount, topics]);
}

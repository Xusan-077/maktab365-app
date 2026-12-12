"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPdfBooksApi } from "@/lib/pdf-books/api";
import { pdfKeys, pdfQueries } from "@/lib/pdf-books/queries";
import { useTopicProgressStore } from "@/stores/topic-progress.store";
import { useAuth } from "./useAuth";

const subscribe = (onChange: () => void) =>
  useTopicProgressStore.persist.onFinishHydration(onChange);
const hydratedNow = () => useTopicProgressStore.persist.hasHydrated();
const NONE: string[] = [];

/**
 * Kitobning tugatilgan mavzulari. Yozuv avval brauzerga tushadi; kirgan foydalanuvchida shu yerdan
 * serverga yuboriladi (oflaynda yoki mehmon bo'lib yig'ilgani ham keyingi ochilishda ketadi).
 */
export function useTopicProgress(bookId: string, { enabled = true } = {}) {
  const { status, signedIn } = useAuth();
  const queryClient = useQueryClient();
  const hydrated = useSyncExternalStore(subscribe, hydratedNow, () => false);
  const local = useTopicProgressStore((s) => s.done[bookId]) ?? NONE;
  const account = useQuery({ ...pdfQueries.topicProgress(bookId), enabled: enabled && signedIn });

  useEffect(() => {
    void useTopicProgressStore.persist.rehydrate();
  }, []);

  const { mutate } = useMutation({
    mutationFn: (ids: string[]) => getPdfBooksApi().completeTopics(ids),
    onSuccess: (_data, ids) => {
      queryClient.setQueryData<string[]>(pdfKeys.topicProgress(bookId), (old = []) => [
        ...new Set([...old, ...ids]),
      ]);
      useTopicProgressStore.getState().synced(bookId, ids);
    },
  });

  useEffect(() => {
    if (enabled && signedIn && local.length > 0) mutate(local);
  }, [enabled, signedIn, local, mutate]);

  const done = useMemo(() => new Set([...(account.data ?? NONE), ...local]), [account.data, local]);
  const ready = hydrated && status !== "loading" && (!signedIn || !account.isPending);
  return { done, ready };
}

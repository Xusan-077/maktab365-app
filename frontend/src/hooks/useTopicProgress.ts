"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getPdfBooksApi, type TopicProgressList } from "@/lib/pdf-books/api";
import { pdfKeys, pdfQueries } from "@/lib/pdf-books/queries";
import { useTopicProgressStore } from "@/stores/topic-progress.store";
import { useAuth } from "./useAuth";

const subscribe = (onChange: () => void) =>
  useTopicProgressStore.persist.onFinishHydration(onChange);
const hydratedNow = () => useTopicProgressStore.persist.hasHydrated();
const NONE: string[] = [];
const NO_SCORES: ReadonlyMap<string, number> = new Map();

/**
 * Kitobning o'qilgan mavzulari (`done`) va eng yaxshi test natijalari (`scores`, % — faqat kirganda). Yozuv avval brauzerga tushadi; kirgan foydalanuvchida shu yerdan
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
      queryClient.setQueryData<TopicProgressList>(pdfKeys.topicProgress(bookId), (old) =>
        old ? { ...old, chapter_ids: [...new Set([...old.chapter_ids, ...ids])] } : old,
      );
      useTopicProgressStore.getState().synced(bookId, ids);
    },
  });

  useEffect(() => {
    if (enabled && signedIn && local.length > 0) mutate(local);
  }, [enabled, signedIn, local, mutate]);

  const done = useMemo(
    () => new Set([...(account.data?.chapter_ids ?? NONE), ...local]),
    [account.data, local],
  );
  const scores = useMemo(() => {
    const topics = account.data?.topics ?? [];
    if (topics.length === 0) return NO_SCORES;
    return new Map(
      topics.flatMap((t) => (t.best_score === null ? [] : [[t.chapter_id, t.best_score] as const])),
    );
  }, [account.data]);
  const ready = hydrated && status !== "loading" && (!signedIn || !account.isPending);
  return { done, scores, ready };
}

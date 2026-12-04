"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getPresentationsApi } from "@/lib/presentations/api";
import {
  progressFromServer,
  recordQuiz as recordQuizScore,
  toProgressWrite,
  visitSlide,
  type DeckProgress,
} from "@/lib/presentations/progress";
import { presentationKeys, presentationQueries } from "@/lib/presentations/queries";
import type { Presentation } from "@/lib/presentations/types";
import { useAuth } from "./useAuth";

/** Har bosishda emas: shuncha jimlikdan keyin bitta PUT. */
const SAVE_DEBOUNCE_MS = 800;

/**
 * Prezentatsiya jarayoni. Kirgan foydalanuvchida backend'da (`me/presentation-progress/`,
 * debounce PUT, sahifadan chiqishda qolgani yuboriladi); mehmonda faqat shu ochilishda (saqlanmaydi).
 * Saqlash xatosi taqdimotni to'xtatmaydi. `ready` — server holati kelguncha `false`
 * (aks holda bo'sh mahalliy holat serverdagini bosib ketardi).
 */
export function usePresentationProgress(presentation: Presentation | null | undefined) {
  const { status, signedIn } = useAuth();
  const queryClient = useQueryClient();
  const id = presentation?.id ?? "";
  const slides = useMemo(() => presentation?.slides ?? [], [presentation]);
  const server = useQuery({
    ...presentationQueries.progress(id),
    enabled: signedIn && Boolean(id),
  });
  const [local, setLocal] = useState<{ id: string; value: DeckProgress } | null>(null);

  const base = useMemo(() => progressFromServer(server.data, slides), [server.data, slides]);
  const progress = local?.id === id ? local.value : base;
  const ready =
    Boolean(presentation) &&
    status !== "loading" &&
    (!signedIn || !server.isPending || server.isError);

  const update = useCallback(
    (change: (value: DeckProgress) => DeckProgress) => {
      setLocal((previous) => {
        const current = previous?.id === id ? previous.value : base;
        const next = change(current);
        return next === current && previous?.id === id ? previous : { id, value: next };
      });
    },
    [base, id],
  );

  const visit = useCallback(
    (index: number) => update((value) => visitSlide(value, index, slides)),
    [slides, update],
  );
  const recordQuiz = useCallback(
    (slideId: string, score: number, total: number) =>
      update((value) => recordQuizScore(value, slideId, score, total)),
    [update],
  );

  // Yuborish: debounce; unmount'da kutilayotgani darhol ketadi.
  const pending = useRef<{ id: string; value: DeckProgress } | null>(null);
  useEffect(() => {
    if (!signedIn || !local || local.id !== id) return;
    pending.current = local;
    const timer = window.setTimeout(() => {
      pending.current = null;
      void send(local.id, local.value);
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);

    async function send(presentationId: string, value: DeckProgress) {
      try {
        const saved = await getPresentationsApi().saveProgress(
          presentationId,
          toProgressWrite(value, new Date()),
        );
        queryClient.setQueryData(presentationKeys.progress(presentationId), saved);
      } catch {
        // Jarayon — qo'shimcha: xato o'quvchini to'xtatmaydi.
      }
    }
  }, [local, id, signedIn, queryClient]);

  useEffect(
    () => () => {
      const last = pending.current;
      if (!last) return;
      pending.current = null;
      void getPresentationsApi()
        .saveProgress(last.id, toProgressWrite(last.value, new Date()))
        .catch(() => undefined);
    },
    [],
  );

  return {
    progress,
    ready,
    /** Serverda saqlangan oxirgi slayd (davom ettirish uchun); yo'q bo'lsa `null`. */
    savedLastSlide: server.data ? base.lastSlide : null,
    visit,
    recordQuiz,
  };
}

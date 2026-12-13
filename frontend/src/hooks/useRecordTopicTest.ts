"use client";

import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getPdfBooksApi } from "@/lib/pdf-books/api";
import { useAuth } from "./useAuth";

/** Tugagan test natijasini (kirgan o'quvchida) bir marta jim yuboradi; xato testni to'xtatmaydi. */
export function useRecordTopicTest(
  chapterId: string,
  result: { correct: number; total: number } | null,
) {
  const { signedIn } = useAuth();
  const queryClient = useQueryClient();
  const sent = useRef(false);
  const correct = result?.correct;
  const total = result?.total;

  useEffect(() => {
    if (!signedIn || sent.current || correct === undefined || !total) return;
    sent.current = true;
    getPdfBooksApi()
      .recordTopicTest(chapterId, correct, total)
      .then(() => queryClient.invalidateQueries({ queryKey: ["pdf-topic-progress"] }))
      .catch(() => undefined);
  }, [signedIn, chapterId, correct, total, queryClient]);
}

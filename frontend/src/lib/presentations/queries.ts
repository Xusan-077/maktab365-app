import { queryOptions } from "@tanstack/react-query";
import { retryUnlessClientError } from "@/lib/api/retry";
import { getPresentationsApi } from "./api";

export const presentationKeys = {
  root: ["presentations"] as const,
  topic: (chapterId: string) => ["presentations", "topic", chapterId] as const,
  progress: (presentationId: string) => ["presentations", "progress", presentationId] as const,
};

export const presentationQueries = {
  /** Mavzu prezentatsiyasi; yo'q bo'lsa `null`. */
  topic: (chapterId: string) =>
    queryOptions({
      queryKey: presentationKeys.topic(chapterId),
      queryFn: () => getPresentationsApi().topicPresentation(chapterId),
      staleTime: 60_000,
      retry: retryUnlessClientError,
    }),
  progress: (presentationId: string) =>
    queryOptions({
      queryKey: presentationKeys.progress(presentationId),
      queryFn: () => getPresentationsApi().progress(presentationId),
      staleTime: Infinity,
      retry: retryUnlessClientError,
    }),
};

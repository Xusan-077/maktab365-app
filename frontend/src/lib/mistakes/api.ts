import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";
import { ROUTES } from "@/lib/utils/routes";

export type MistakeSummary = components["schemas"]["MistakeSummary"];
export type MistakeResult = components["schemas"]["MistakeAnswer"];

/** Qaysi xatolar ustida ishlanadi: hammasi, bitta fan yoki bitta mavzu. */
export interface MistakeScope {
  subject?: string;
  chapterId?: string;
}

export const mistakesApi = {
  async summary(): Promise<MistakeSummary> {
    return unwrap(await createHttpClient().GET("/api/v1/me/mistakes/"));
  },

  async practice({ subject, chapterId }: MistakeScope) {
    const result = await createHttpClient().GET("/api/v1/me/mistakes/practice/", {
      params: { query: { subject, chapter_id: chapterId } },
    });
    return unwrap(result).questions;
  },

  async answer(questionId: string, optionId: string): Promise<MistakeResult> {
    const result = await createHttpClient().POST("/api/v1/me/mistakes/answer/", {
      body: { question_id: questionId, option_id: optionId },
    });
    return unwrap(result);
  },
};

export const mistakeQueries = {
  root: ["mistakes"] as const,
  summary: () =>
    queryOptions({
      queryKey: ["mistakes", "summary"] as const,
      queryFn: () => mistakesApi.summary(),
      staleTime: 0,
    }),
  /** Mashq davomida ro'yxat o'zgarmaydi: har kirishda yangisi olinadi. */
  practice: (scope: MistakeScope, round: number) =>
    queryOptions({
      queryKey: ["mistakes", "practice", scope, round] as const,
      queryFn: () => mistakesApi.practice(scope),
      staleTime: Infinity,
      gcTime: 0,
      refetchOnReconnect: false,
    }),
};

export function practicePath({ subject, chapterId }: MistakeScope = {}): string {
  const params = new URLSearchParams();
  if (subject) params.set("fan", subject);
  if (chapterId) params.set("mavzu", chapterId);
  const query = params.toString();
  return query ? `${ROUTES.cabinetMistakesPractice}?${query}` : ROUTES.cabinetMistakesPractice;
}

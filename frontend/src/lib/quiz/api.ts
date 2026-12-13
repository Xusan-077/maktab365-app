import { queryOptions } from "@tanstack/react-query";
import { createHttpClient, unwrap } from "@/lib/api/http-client";
import type { components } from "@/lib/api/schema";

export type QuizSession = components["schemas"]["QuizSession"];
export type QuizAnswerResult = components["schemas"]["QuizAnswer"];
export type QuizQuestion = components["schemas"]["QuestionPublic"];

/** Mavzu testi (faqat kirgan foydalanuvchi): to'g'ri javob serverda tekshiriladi. */
export const quizApi = {
  /** Faol sessiya bo'lsa o'sha qaytadi (takror chaqirish xavfsiz). */
  async start(chapterId: string): Promise<QuizSession> {
    const result = await createHttpClient().POST("/api/v1/me/quiz/sessions/", {
      body: { chapter_id: chapterId },
    });
    return unwrap(result);
  },

  /** Takror so'rov o'sha natijani qaytaradi: XP va jon ikki marta o'zgarmaydi. */
  async answer(sessionId: string, questionId: string, optionId: string): Promise<QuizAnswerResult> {
    const result = await createHttpClient().POST("/api/v1/me/quiz/sessions/{id}/answer/", {
      params: { path: { id: sessionId } },
      body: { question_id: questionId, option_id: optionId },
    });
    return unwrap(result);
  },

  async xp(): Promise<number> {
    return unwrap(await createHttpClient().GET("/api/v1/me/xp/")).xp;
  },
};

export const quizQueries = {
  session: (chapterId: string) =>
    queryOptions({
      queryKey: ["quiz", "session", chapterId] as const,
      queryFn: () => quizApi.start(chapterId),
      staleTime: Infinity,
      gcTime: 0,
      refetchOnReconnect: false,
    }),
  xp: () => queryOptions({ queryKey: ["quiz", "xp"] as const, queryFn: () => quizApi.xp() }),
};

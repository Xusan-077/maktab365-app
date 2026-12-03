/**
 * Prezentatsiya jarayoni (sof): ko'rilgan slaydlar, oxirgi slayd va quiz ballari.
 * Backend PUT butun holatni almashtiradi (qat'iy yangiroq `updated_at` yutadi), shuning uchun
 * mijoz doim to'liq yig'ma holatni yuboradi.
 */

import type { PresentationProgress, PresentationProgressWrite, Slide } from "./types";

export interface QuizScore {
  score: number;
  total: number;
}

export interface DeckProgress {
  lastSlide: number;
  completed: readonly string[];
  quizScores: Readonly<Record<string, QuizScore>>;
}

export const EMPTY_PROGRESS: DeckProgress = { lastSlide: 0, completed: [], quizScores: {} };

/** Server javobi → holat; endi mavjud bo'lmagan slayd id'lari tashlanadi. */
export function progressFromServer(
  row: PresentationProgress | null | undefined,
  slides: readonly Slide[],
): DeckProgress {
  if (!row) return EMPTY_PROGRESS;
  const ids = new Set(slides.map((slide) => slide.id));
  const quizScores: Record<string, QuizScore> = {};
  for (const [id, value] of Object.entries(row.quiz_scores ?? {})) {
    if (ids.has(id)) quizScores[id] = { score: value.score, total: value.total };
  }
  return {
    lastSlide: Math.min(Math.max(0, row.last_slide), Math.max(0, slides.length - 1)),
    completed: row.completed_slides.filter((id) => ids.has(id)),
    quizScores,
  };
}

export function visitSlide(
  progress: DeckProgress,
  index: number,
  slides: readonly Slide[],
): DeckProgress {
  const id = slides[index]?.id;
  if (!id) return progress;
  if (progress.lastSlide === index && progress.completed.includes(id)) return progress;
  return {
    ...progress,
    lastSlide: index,
    completed: progress.completed.includes(id) ? progress.completed : [...progress.completed, id],
  };
}

/** Eng yaxshi natija saqlanadi (qayta yechish ballni pasaytirmaydi). */
export function recordQuiz(
  progress: DeckProgress,
  slideId: string,
  score: number,
  total: number,
): DeckProgress {
  const previous = progress.quizScores[slideId];
  if (previous && previous.total === total && previous.score >= score) return progress;
  return { ...progress, quizScores: { ...progress.quizScores, [slideId]: { score, total } } };
}

export function toProgressWrite(progress: DeckProgress, at: Date): PresentationProgressWrite {
  return {
    last_slide: progress.lastSlide,
    completed_slides: [...progress.completed],
    quiz_scores: { ...progress.quizScores },
    updated_at: at.toISOString(),
  };
}

export interface ProgressSummary {
  viewed: number;
  total: number;
  quizScore: number;
  quizTotal: number;
}

export function summarizeProgress(
  progress: DeckProgress,
  slides: readonly Slide[],
): ProgressSummary {
  let quizScore = 0;
  let quizTotal = 0;
  for (const value of Object.values(progress.quizScores)) {
    quizScore += value.score;
    quizTotal += value.total;
  }
  const ids = new Set(slides.map((slide) => slide.id));
  return {
    viewed: progress.completed.filter((id) => ids.has(id)).length,
    total: slides.length,
    quizScore,
    quizTotal,
  };
}

/**
 * Boshlang'ich slayd: URL'dagi `?slayd=N` (1 dan) ustun; bo'lmasa saqlangan oxirgi slayd
 * (oxirigacha ko'rilgan bo'lsa — boshidan).
 */
export function startIndex(raw: string | null, saved: number | null, count: number): number {
  if (count === 0) return 0;
  const fromUrl = Number(raw);
  if (raw !== null && Number.isInteger(fromUrl))
    return Math.min(count - 1, Math.max(0, fromUrl - 1));
  if (saved === null || saved <= 0 || saved >= count - 1) return 0;
  return saved;
}

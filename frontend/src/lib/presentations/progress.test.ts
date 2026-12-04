import { describe, expect, it } from "vitest";
import {
  EMPTY_PROGRESS,
  progressFromServer,
  recordQuiz,
  startIndex,
  summarizeProgress,
  toProgressWrite,
  visitSlide,
} from "./progress";
import type { Slide } from "./types";

const slides = [
  { id: "a", type: "bullets", heading: "A", items: ["x"] },
  { id: "b", type: "bullets", heading: "B", items: ["y"] },
  { id: "c", type: "bullets", heading: "C", items: ["z"] },
] as Slide[];

describe("progress", () => {
  it("serverdan: noma'lum id'lar tashlanadi, oxirgi slayd chegarada", () => {
    const state = progressFromServer(
      {
        presentation_id: "p",
        last_slide: 9,
        completed_slides: ["a", "eski"],
        quiz_scores: { b: { score: 2, total: 3 }, eski: { score: 1, total: 1 } },
        updated_at: "2026-12-01T10:00:00Z",
      },
      slides,
    );
    expect(state).toEqual({
      lastSlide: 2,
      completed: ["a"],
      quizScores: { b: { score: 2, total: 3 } },
    });
    expect(progressFromServer(null, slides)).toBe(EMPTY_PROGRESS);
  });

  it("ko'rish yig'iladi; o'zgarmasa o'sha obyekt qaytadi", () => {
    const one = visitSlide(EMPTY_PROGRESS, 1, slides);
    const two = visitSlide(one, 0, slides);
    expect(two).toEqual({ lastSlide: 0, completed: ["b", "a"], quizScores: {} });
    expect(visitSlide(two, 0, slides)).toBe(two);
    expect(visitSlide(two, 7, slides)).toBe(two);
  });

  it("quiz: eng yaxshi natija qoladi", () => {
    const first = recordQuiz(EMPTY_PROGRESS, "q", 3, 5);
    expect(recordQuiz(first, "q", 2, 5)).toBe(first);
    expect(recordQuiz(first, "q", 5, 5).quizScores.q).toEqual({ score: 5, total: 5 });
  });

  it("PUT tanasi va yig'indi", () => {
    const state = recordQuiz(visitSlide(EMPTY_PROGRESS, 2, slides), "c", 4, 5);
    expect(toProgressWrite(state, new Date("2026-12-03T00:00:00Z"))).toEqual({
      last_slide: 2,
      completed_slides: ["c"],
      quiz_scores: { c: { score: 4, total: 5 } },
      updated_at: "2026-12-03T00:00:00.000Z",
    });
    expect(summarizeProgress(state, slides)).toEqual({
      viewed: 1,
      total: 3,
      quizScore: 4,
      quizTotal: 5,
    });
  });

  it("boshlang'ich slayd: URL > saqlangan; oxirida bo'lsa — boshidan", () => {
    expect(startIndex("3", 1, 10)).toBe(2);
    expect(startIndex("99", 1, 10)).toBe(9);
    expect(startIndex(null, 4, 10)).toBe(4);
    expect(startIndex(null, 9, 10)).toBe(0);
    expect(startIndex("abc", 4, 10)).toBe(4);
    expect(startIndex(null, null, 0)).toBe(0);
  });
});

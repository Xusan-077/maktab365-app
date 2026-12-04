import type { AdminGameDashboard } from "./types";

export type CoverageGrade = AdminGameDashboard["coverage"][number];
export type CoverageBook = CoverageGrade["books"][number];
export type CoverageTopic = CoverageBook["topics"][number];

/** Butun foiz (0 — umumiy 0 bo'lsa). */
export function sharePercent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

/** Soniya → daqiqa va soniya. */
export function durationParts(seconds: number): { minutes: number; seconds: number } {
  const total = Math.max(0, Math.round(seconds));
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

/** Mavzuda muammo bor: o'ynalmaydi yoki to'liq bo'lmagan savoli bor. */
export const topicHasProblem = (topic: CoverageTopic) =>
  !topic.playable || topic.incomplete_questions > 0;

/** «Faqat muammolilar»: bo'sh qolgan darslik va sinflar olib tashlanadi. */
export function filterCoverage(coverage: CoverageGrade[], onlyProblems: boolean): CoverageGrade[] {
  if (!onlyProblems) return coverage;
  return coverage
    .map((grade) => ({
      ...grade,
      books: grade.books
        .map((book) => ({ ...book, topics: book.topics.filter(topicHasProblem) }))
        .filter((book) => book.topics.length > 0),
    }))
    .filter((grade) => grade.books.length > 0);
}

/** Sinf yig'masi: mavzular, savollar, to'liq bo'lmaganlar, o'ynaladiganlar. */
export function gradeSummary(grade: CoverageGrade) {
  const topics = grade.books.flatMap((book) => book.topics);
  return {
    topics: topics.length,
    questions: topics.reduce((sum, topic) => sum + topic.questions, 0),
    incomplete: topics.reduce((sum, topic) => sum + topic.incomplete_questions, 0),
    playable: topics.filter((topic) => topic.playable).length,
  };
}

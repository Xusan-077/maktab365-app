import type { AdminGameCoverageTopic, AdminGameDashboard } from "./types";

export type CoverageGrade = AdminGameDashboard["coverage"][number];
export type CoverageBook = CoverageGrade["books"][number];
export type CoverageTopic = AdminGameCoverageTopic;

/** Butun foiz (0 — umumiy 0 bo'lsa). */
export function sharePercent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

/** Soniya → daqiqa va soniya. */
export function durationParts(seconds: number): { minutes: number; seconds: number } {
  const total = Math.max(0, Math.round(seconds));
  return { minutes: Math.floor(total / 60), seconds: total % 60 };
}

/** Mavzuda o'yin savollari bor (yo'q bo'lsa — mavzu qo'shilmagan yoki savolsiz, kulrang). */
export const topicHasGame = (topic: CoverageTopic) => topic.questions > 0;

/**
 * Mavzuda muammo bor: savoli bor, lekin o'ynalmaydi yoki to'liq bo'lmagan savoli bor. O'yini yo'q
 * (qo'shilmagan yoki savolsiz) mavzu muammo emas — u kulrang ko'rinadi.
 */
export const topicHasProblem = (topic: CoverageTopic) =>
  topicHasGame(topic) && (!topic.playable || topic.incomplete_questions > 0);

/** Darslikdagi mavzular soni: darslik — mundarija bo'limlari, erkin — o'yin mavzulari. */
export const bookTopicTotal = (book: CoverageBook) => (book.id ? book.chapters : book.topics);

/** «Faqat muammolilar»: muammoli mavzusi yo'q darslik va bo'sh qolgan sinflar olib tashlanadi. */
export function filterCoverage(coverage: CoverageGrade[], onlyProblems: boolean): CoverageGrade[] {
  if (!onlyProblems) return coverage;
  return coverage
    .map((grade) => ({ ...grade, books: grade.books.filter((book) => book.problem_topics > 0) }))
    .filter((grade) => grade.books.length > 0);
}

/** Darslik ochilganda kelgan mavzular — «Faqat muammolilar» bo'lsa faqat muammolilari. */
export function filterTopics(topics: CoverageTopic[], onlyProblems: boolean): CoverageTopic[] {
  return onlyProblems ? topics.filter(topicHasProblem) : topics;
}

/**
 * Sinf yig'masi (darsliklar yig'masidan): mavzular (darsliklarda — mundarija bo'limlari), o'yini
 * borlari, savollar, to'liq bo'lmaganlar, o'ynaladiganlar.
 */
export function gradeSummary(grade: CoverageGrade) {
  return grade.books.reduce(
    (sum, book) => ({
      topics: sum.topics + bookTopicTotal(book),
      covered: sum.covered + book.covered_chapters,
      questions: sum.questions + book.questions,
      incomplete: sum.incomplete + book.incomplete_questions,
      playable: sum.playable + book.playable_topics,
    }),
    { topics: 0, covered: 0, questions: 0, incomplete: 0, playable: 0 },
  );
}

/**
 * Mavzu betlari oralig'i (modalda faqat shular ochiladi): `end` boshidan kichik bo'lmaydi,
 * hujjat ochilgach (`numPages`) uning chegarasiga keltiriladi.
 */
export function topicPageRange(
  page: number,
  endPage: number,
  numPages?: number,
): { first: number; last: number } {
  const limit = numPages && numPages > 0 ? numPages : Number.POSITIVE_INFINITY;
  const first = Math.max(1, Math.min(page, limit));
  const last = Math.max(first, Math.min(endPage, limit));
  return { first, last };
}

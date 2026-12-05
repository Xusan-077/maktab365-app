import { describe, expect, it } from "vitest";
import {
  durationParts,
  filterCoverage,
  filterTopics,
  gradeSummary,
  sharePercent,
  topicPageRange,
  type CoverageBook,
  type CoverageGrade,
  type CoverageTopic,
} from "./game-dashboard";
import { gameTopicsListHref, gamesAdminSection } from "./game-topics";

const topic = (over: Partial<CoverageTopic> = {}): CoverageTopic => ({
  id: "t",
  title: "Mavzu",
  kind: "textbook",
  level: 0,
  has_topic: true,
  page: 3,
  end_page: 5,
  questions: 10,
  active_questions: 10,
  incomplete_questions: 0,
  playable: true,
  sessions: 0,
  ...over,
});

const book = (over: Partial<CoverageBook> = {}): CoverageBook => ({
  id: "b1",
  title: { uz: "Kitob" },
  subject: null,
  chapters: 3,
  covered_chapters: 2,
  topics: 2,
  playable_topics: 2,
  problem_topics: 1,
  questions: 20,
  incomplete_questions: 2,
  sessions: 0,
  ...over,
});

const coverage: CoverageGrade[] = [
  { grade: 5, books: [book(), book({ id: "b2", problem_topics: 0, topics: 1, questions: 5 })] },
  { grade: 6, books: [book({ id: null, title: null, chapters: 0, problem_topics: 0 })] },
];

describe("game dashboard", () => {
  it("mavzu betlari oralig'i hujjat chegarasida", () => {
    expect(topicPageRange(3, 5)).toEqual({ first: 3, last: 5 });
    expect(topicPageRange(3, 2)).toEqual({ first: 3, last: 3 });
    expect(topicPageRange(10, 40, 12)).toEqual({ first: 10, last: 12 });
    expect(topicPageRange(20, 25, 12)).toEqual({ first: 12, last: 12 });
  });

  it("foiz va davomiylik", () => {
    expect(sharePercent(1, 3)).toBe(33);
    expect(sharePercent(5, 0)).toBe(0);
    expect(durationParts(125)).toEqual({ minutes: 2, seconds: 5 });
  });

  it("faqat muammoli darsliklar, bo'sh sinflarsiz", () => {
    expect(filterCoverage(coverage, false)).toBe(coverage);
    const problems = filterCoverage(coverage, true);
    expect(problems.map((grade) => grade.grade)).toEqual([5]);
    expect(problems[0].books.map((item) => item.id)).toEqual(["b1"]);
  });

  it("ochilgan darslik mavzulari filtri", () => {
    const topics = [
      topic({ id: "ok" }),
      topic({ id: "broken", incomplete_questions: 2 }),
      topic({ id: "few", playable: false }),
      topic({
        id: "missing",
        has_topic: false,
        questions: 0,
        active_questions: 0,
        playable: false,
      }),
      topic({ id: "empty", questions: 0, active_questions: 0, playable: false }),
    ];
    expect(filterTopics(topics, false)).toBe(topics);
    expect(filterTopics(topics, true).map((item) => item.id)).toEqual(["broken", "few"]);
  });

  it("sinf yig'masi darsliklardan (darslik mavzulari — mundarija bo'limlari)", () => {
    expect(gradeSummary(coverage[0])).toEqual({
      topics: 6,
      covered: 4,
      questions: 25,
      incomplete: 4,
      playable: 4,
    });
  });

  it("bo'lim: dashboard yoki mavzular", () => {
    expect(gamesAdminSection(new URLSearchParams(""))).toBe("dashboard");
    expect(gamesAdminSection(new URLSearchParams("bolim=mavzular"))).toBe("topics");
    expect(gamesAdminSection(new URLSearchParams("sinf=5"))).toBe("topics");
    expect(gameTopicsListHref("/admin/oyinlar", {})).toBe("/admin/oyinlar?bolim=mavzular");
    expect(gameTopicsListHref("/admin/oyinlar", { grade: 5 })).toBe("/admin/oyinlar?sinf=5");
  });
});

import { describe, expect, it } from "vitest";
import {
  durationParts,
  filterCoverage,
  gradeSummary,
  sharePercent,
  type CoverageGrade,
  type CoverageTopic,
} from "./game-dashboard";
import { gameTopicsListHref, gamesAdminSection } from "./game-topics";

const topic = (over: Partial<CoverageTopic> = {}): CoverageTopic => ({
  id: "t",
  title: "Mavzu",
  kind: "textbook",
  questions: 10,
  active_questions: 10,
  incomplete_questions: 0,
  playable: true,
  sessions: 0,
  ...over,
});

const coverage: CoverageGrade[] = [
  {
    grade: 5,
    books: [
      {
        id: "b1",
        title: { uz: "Kitob" },
        subject: null,
        chapters: 3,
        topics: [topic({ id: "ok" }), topic({ id: "broken", incomplete_questions: 2 })],
      },
    ],
  },
  { grade: 6, books: [{ id: null, title: null, subject: null, chapters: 0, topics: [topic()] }] },
];

describe("game dashboard", () => {
  it("foiz va davomiylik", () => {
    expect(sharePercent(1, 3)).toBe(33);
    expect(sharePercent(5, 0)).toBe(0);
    expect(durationParts(125)).toEqual({ minutes: 2, seconds: 5 });
  });

  it("faqat muammoli mavzular, bo'sh sinflarsiz", () => {
    expect(filterCoverage(coverage, false)).toBe(coverage);
    const problems = filterCoverage(coverage, true);
    expect(problems.map((grade) => grade.grade)).toEqual([5]);
    expect(problems[0].books[0].topics.map((item) => item.id)).toEqual(["broken"]);
    expect(
      filterCoverage(
        [{ grade: 7, books: [{ ...coverage[0].books[0], topics: [topic({ playable: false })] }] }],
        true,
      ),
    ).toHaveLength(1);
  });

  it("sinf yig'masi", () => {
    expect(gradeSummary(coverage[0])).toEqual({
      topics: 2,
      questions: 20,
      incomplete: 2,
      playable: 2,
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

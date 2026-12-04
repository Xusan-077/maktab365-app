import { describe, expect, it } from "vitest";
import type { GameTopic } from "./api";
import { groupTopicsByTextbook } from "./groups";

const algebra = { id: "b1", slug: "9-sinf-algebra", title: { uz: "Algebra" } };
const geometry = { id: "b2", slug: "9-sinf-geometriya", title: { uz: "Geometriya" } };
const math = { slug: "matematika", title: { uz: "Matematika" } };

const topic = (id: string, over: Partial<GameTopic> = {}): GameTopic => ({
  id,
  slug: `${id}-slug`,
  kind: "textbook",
  title: id,
  subject: math,
  grade: 9,
  textbook: algebra,
  question_count: 10,
  ...over,
});

describe("groupTopicsByTextbook", () => {
  it("bir darslik mavzulari bitta guruhda, tartib birinchi uchragan joy bo'yicha", () => {
    const groups = groupTopicsByTextbook([
      topic("a1"),
      topic("g1", { textbook: geometry }),
      topic("a2"),
    ]);
    expect(groups.map((group) => group.key)).toEqual(["book:b1", "book:b2"]);
    expect(groups[0].topics.map((item) => item.id)).toEqual(["a1", "a2"]);
    expect(groups[1].textbook?.slug).toBe("9-sinf-geometriya");
  });

  it("erkin mavzular sinf va fan bo'yicha alohida guruh", () => {
    const groups = groupTopicsByTextbook([
      topic("f1", { kind: "free", textbook: null, grade: 5 }),
      topic("f2", { kind: "free", textbook: null, grade: 5 }),
      topic("f3", { kind: "free", textbook: null, grade: 5, subject: null }),
      topic("f4", { kind: "free", textbook: null, grade: 6 }),
    ]);
    expect(groups.map((group) => [group.key, group.topics.length])).toEqual([
      ["free:5:matematika", 2],
      ["free:5:", 1],
      ["free:6:matematika", 1],
    ]);
  });

  it("bo'sh ro'yxat — guruh yo'q", () => {
    expect(groupTopicsByTextbook([])).toEqual([]);
  });
});

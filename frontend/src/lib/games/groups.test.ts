import { describe, expect, it } from "vitest";
import type { GameTopic } from "./api";
import { groupTopicsBySubject, groupTopicsByTextbook, sectionsOf } from "./groups";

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
  chapter_level: 1,
  parent_chapter: null,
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

describe("groupTopicsBySubject", () => {
  it("fan bo'yicha, API tartibida; fansiz erkin mavzular — alohida", () => {
    const fizika = { slug: "fizika", title: { uz: "Fizika" } };
    const groups = groupTopicsBySubject([
      topic("a"),
      topic("b", { subject: fizika }),
      topic("c"),
      topic("d", { subject: null, textbook: null }),
    ]);
    expect(groups.map((g) => [g.key, g.topics.map((t) => t.id)])).toEqual([
      [groups[0].subject?.slug, ["a", "c"]],
      ["fizika", ["b"]],
      ["free", ["d"]],
    ]);
  });
});

describe("sectionsOf", () => {
  const bob = topic("bob1", { chapter_level: 0, parent_chapter: null, title: "I bob" });
  const s1 = topic("s1", { parent_chapter: { id: "bob1", title: "I bob" } });
  const s2 = topic("s2", { parent_chapter: { id: "bob1", title: "I bob" } });
  // Ikkinchi bob o'zi o'ynalmaydi — faqat mavzusi bor.
  const s3 = topic("s3", { parent_chapter: { id: "bob2", title: "II bob" } });

  it("bob va mavzular alohida; o'ynalmaydigan bob nomi sarlavha bo'ladi", () => {
    const sections = sectionsOf([bob, s1, s2, s3]);
    expect(
      sections.map((s) => [s.title, s.chapter?.id ?? null, s.topics.map((t) => t.id)]),
    ).toEqual([
      ["I bob", "bob1", ["s1", "s2"]],
      ["II bob", null, ["s3"]],
    ]);
  });

  it("erkin mavzular — sarlavhasiz bitta bo'lim", () => {
    const free = (id: string) =>
      topic(id, { kind: "free", textbook: null, chapter_level: null, parent_chapter: null });
    expect(sectionsOf([free("f1"), free("f2")])).toEqual([
      {
        key: "",
        title: null,
        chapter: null,
        topics: [expect.objectContaining({ id: "f1" }), expect.objectContaining({ id: "f2" })],
      },
    ]);
  });
});

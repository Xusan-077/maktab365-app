import { describe, expect, it } from "vitest";
import {
  allTopics,
  bookPercent,
  buildMap,
  coveredTopics,
  currentTopicId,
  newlyCompleted,
  PASS_SCORE,
  REGION_CHUNK,
  topicStatus,
} from "./map";

const leaf = (id: string, page: number) => ({ id, title: id, page, slides: null });
const toc = [
  leaf("intro", 3),
  { ...leaf("bob1", 5), children: [leaf("a", 6), leaf("b", 9)] },
  { ...leaf("bob2", 12), children: [leaf("c", 12)] },
];
const regions = buildMap(toc, 20);
const topics = allTopics(regions);

describe("buildMap", () => {
  it("makes a region per chapter and keeps loose rows apart", () => {
    expect(regions.map((r) => r.title)).toEqual([null, "bob1", "bob2"]);
    expect(topics.map((t) => [t.id, t.number, t.startPage, t.endPage])).toEqual([
      ["intro", 1, 3, 5],
      ["a", 2, 6, 8],
      ["b", 3, 9, 11],
      ["c", 4, 12, 20],
    ]);
  });

  it("splits a flat contents list into chunks", () => {
    const flat = Array.from({ length: REGION_CHUNK + 1 }, (_, i) => leaf(`t${i}`, i + 1));
    expect(buildMap(flat, 30).map((r) => r.topics.length)).toEqual([REGION_CHUNK, 1]);
  });

  it("keeps a one-page range when topics share a page", () => {
    const shared = allTopics(buildMap([leaf("x", 4), leaf("y", 4)], 10));
    expect(shared.map((t) => t.endPage)).toEqual([4, 10]);
  });
});

describe("newlyCompleted", () => {
  it("needs every page of the topic and the last one on screen", () => {
    expect(newlyCompleted(topics, new Set([6, 7, 8]), [8])).toEqual(["a"]);
    expect(newlyCompleted(topics, new Set([6, 7, 8]), [7])).toEqual([]);
  });

  it("ignores a direct jump to the last page", () => {
    expect(newlyCompleted(topics, new Set([8]), [8])).toEqual([]);
  });
});

describe("currentTopicId", () => {
  it("prefers the unfinished topic being read, then the first unfinished one", () => {
    expect(currentTopicId(topics, new Set(), 10)).toBe("b");
    expect(currentTopicId(topics, new Set(["b"]), 10)).toBe("intro");
    expect(currentTopicId(topics, new Set(topics.map((t) => t.id)), null)).toBeNull();
  });
});

describe("topicStatus", () => {
  const read = new Set(["a"]);
  const scores = new Map([
    ["b", PASS_SCORE],
    ["c", PASS_SCORE - 1],
  ]);

  it("passes from 70%, otherwise falls back to reading", () => {
    expect(topicStatus("a", read, scores)).toBe("read");
    expect(topicStatus("b", read, scores)).toBe("passed");
    expect(topicStatus("c", read, scores)).toBe("new");
    expect(topicStatus("intro", read, scores)).toBe("new");
  });

  it("counts read or passed topics towards the book percent", () => {
    const covered = coveredTopics(topics, read, scores);
    expect([...covered]).toEqual(["a", "b"]);
    expect(bookPercent(topics.length, covered.size)).toBe(50);
    expect(bookPercent(0, 0)).toBe(0);
  });
});

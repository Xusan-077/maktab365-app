import { describe, expect, it } from "vitest";
import { allTopics, buildMap, currentTopicId, newlyCompleted, REGION_CHUNK } from "./map";

const leaf = (id: string, page: number) => ({ id, title: id, page, slides: null });
const toc = [
  leaf("intro", 3),
  { ...leaf("bob1", 5), children: [leaf("a", 6), leaf("b", 9)] },
  { ...leaf("bob2", 12), children: [leaf("c", 12)] },
];
const regions = buildMap(toc, 20, "exact");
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

  it("starts colors from the subject group and cycles", () => {
    expect(buildMap(toc, 20, "social").map((r) => r.group)).toEqual(["social", "arts", "exact"]);
  });

  it("splits a flat contents list into chunks", () => {
    const flat = Array.from({ length: REGION_CHUNK + 1 }, (_, i) => leaf(`t${i}`, i + 1));
    expect(buildMap(flat, 30, "exact").map((r) => r.topics.length)).toEqual([REGION_CHUNK, 1]);
  });

  it("keeps a one-page range when topics share a page", () => {
    const shared = allTopics(buildMap([leaf("x", 4), leaf("y", 4)], 10, "exact"));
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

import { describe, expect, it } from "vitest";
import { parseGameTopicParams, serializeGameTopicParams, withGameTopicFilter } from "./game-topics";

const parse = (query: string) => parseGameTopicParams(new URLSearchParams(query));

describe("o'yin mavzulari filtrlari (URL)", () => {
  it("o'qiydi", () => {
    expect(parse("sinf=5&tur=erkin&sahifa=2&q=%20poy%20")).toEqual({
      search: "poy",
      grade: 5,
      subject: undefined,
      kind: "free",
      status: undefined,
      page: 2,
    });
    expect(parse("tur=darslik").kind).toBe("textbook");
    expect(parse("fan=ona-tili&holat=savol-kerak")).toMatchObject({
      subject: "ona-tili",
      status: "needs",
    });
  });

  it("yaroqsizlarini tashlaydi", () => {
    expect(parse("sinf=14&tur=x&sahifa=0&fan=Bad%20Slug&holat=x")).toEqual({
      search: undefined,
      grade: undefined,
      subject: undefined,
      kind: undefined,
      status: undefined,
      page: undefined,
    });
  });

  it("kanonik ko'rinishda yozadi (1-sahifa va bo'shlar yozilmaydi)", () => {
    expect(serializeGameTopicParams({ grade: 5, kind: "textbook", page: 1 })).toBe(
      "sinf=5&tur=darslik",
    );
    expect(serializeGameTopicParams({ search: "a", kind: "free", page: 3 })).toBe(
      "q=a&tur=erkin&sahifa=3",
    );
    expect(serializeGameTopicParams({})).toBe("");
    expect(
      serializeGameTopicParams({ grade: 7, subject: "fizika", kind: "free", status: "playable" }),
    ).toBe("sinf=7&fan=fizika&tur=erkin&holat=oynaladi");
  });

  it("filtr o'zgarsa sahifa tushadi", () => {
    expect(withGameTopicFilter({ grade: 5, page: 4 }, { grade: 7 })).toEqual({
      grade: 7,
      page: undefined,
    });
  });
});

import { topicReadiness } from "./game-topics";

const topic = (over: Partial<Parameters<typeof topicReadiness>[0]> = {}) => ({
  kind: "free" as const,
  is_active: true,
  active_question_count: 8,
  playable: true,
  ...over,
});

describe("topicReadiness", () => {
  it("o'ynaladi", () => {
    expect(topicReadiness(topic())).toEqual({ state: "playable", filled: 8, missing: 0 });
  });
  it("savol yetmaydi", () => {
    expect(topicReadiness(topic({ active_question_count: 3, playable: false }))).toEqual({
      state: "needs",
      filled: 3,
      missing: 5,
    });
  });
  it("erkin mavzu yashirilgan (savoli yetarli bo'lsa ham)", () => {
    expect(topicReadiness(topic({ is_active: false, playable: false })).state).toBe("hidden");
  });
  it("darslik nashr qilinmagan", () => {
    expect(topicReadiness(topic({ kind: "textbook", playable: false })).state).toBe("unpublished");
  });
  it("to'ldirilgan segmentlar 8 dan oshmaydi", () => {
    expect(topicReadiness(topic({ active_question_count: 30 })).filled).toBe(8);
  });
});

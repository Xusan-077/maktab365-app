import { describe, expect, it } from "vitest";
import { ROUTES } from "@/lib/utils/routes";
import {
  gameExitHref,
  isTeacherTopic,
  parseTeacherTopicSlug,
  teacherGameTopic,
  teacherTopicSlug,
} from "./teacher";

const ID = "3f2a9c1d-0b4e-4a6f-9d2e-1c5b7a8e9f00";

describe("ustoz o'yini mavzusi", () => {
  it("slug id'ni saqlaydi (o'yin turi o'ynashda tanlanadi)", () => {
    const slug = teacherTopicSlug(ID);
    expect(parseTeacherTopicSlug(slug)).toEqual({ id: ID });
    expect(isTeacherTopic(slug)).toBe(true);
  });

  it("admin mavzu slug'lari ustoz o'yini emas", () => {
    expect(parseTeacherTopicSlug("kvadrat-tenglamalar-3f2a9c1d0b4e")).toBeNull();
    expect(parseTeacherTopicSlug("ustoz~noma'lum")).toBeNull();
    expect(parseTeacherTopicSlug(undefined)).toBeNull();
  });

  it("sintetik mavzu va chiqish manzili", () => {
    const topic = teacherGameTopic({
      id: ID,
      title: "Tarix",
      question_count: 9,
    });
    expect(topic.slug).toBe(teacherTopicSlug(ID));
    expect(topic.question_count).toBe(9);
    expect(gameExitHref(topic.slug)).toBe(ROUTES.teacherGames);
    expect(gameExitHref("algebra-3f2a9c1d0b4e")).toBe(ROUTES.games);
  });
});

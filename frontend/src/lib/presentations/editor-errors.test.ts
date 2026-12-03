import { describe, expect, it } from "vitest";
import { errorMapFrom, groupErrors, slideErrorCount, slideFieldErrors } from "./editor-errors";

const ERRORS = {
  slides: ["deck_too_short", "quiz_required"],
  "slides.10.questions.1.answer": ["answer_out_of_range"],
  "slides.2": ["too_many_words"],
  "slides.2.heading": ["required", "too_long"],
  "slides.0.type": ["first_slide_must_be_title"],
  title: ["required"],
};

describe("groupErrors", () => {
  it("to'plam va slayd xatolari ajratiladi, slaydlar indeks tartibida", () => {
    const grouped = groupErrors(ERRORS);
    expect(grouped.deck).toEqual([
      { field: "slides", codes: ["deck_too_short", "quiz_required"] },
      { field: "title", codes: ["required"] },
    ]);
    expect([...grouped.slides.keys()]).toEqual([0, 2, 10]);
    expect(grouped.slides.get(10)).toEqual([
      { path: ["questions", 1, "answer"], codes: ["answer_out_of_range"] },
    ]);
    expect(grouped.slides.get(2)).toContainEqual({ path: [], codes: ["too_many_words"] });
  });

  it("bo'sh yoki noto'g'ri kirish", () => {
    expect(groupErrors(null).deck).toEqual([]);
    expect(groupErrors({ x: [] as string[] }).deck).toEqual([]);
  });

  it("slideFieldErrors / slideErrorCount", () => {
    const grouped = groupErrors(ERRORS);
    expect(slideFieldErrors(grouped, 2)).toEqual({
      "": ["too_many_words"],
      heading: ["required", "too_long"],
    });
    expect(slideErrorCount(grouped, 2)).toBe(3);
    expect(slideErrorCount(grouped, 5)).toBe(0);
  });
});

describe("errorMapFrom", () => {
  it("faqat validation_error", () => {
    expect(errorMapFrom("validation_error", { "slides.1.id": ["duplicate_id"] })).toEqual({
      "slides.1.id": ["duplicate_id"],
    });
    expect(errorMapFrom("presentation_exists", { a: ["b"] })).toBeNull();
    expect(errorMapFrom("validation_error", undefined)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { SUBJECT_TONES, subjectTone } from "./subject-tone";

describe("subjectTone", () => {
  it("ma'lum fanlar — qo'lda berilgan ohang", () => {
    expect(subjectTone("matematika")).toBe(0);
    expect(subjectTone("fizika")).toBe(2);
    expect(subjectTone("biologiya")).toBe(4);
  });

  it("fansiz mavzu — 0", () => {
    expect(subjectTone(null)).toBe(0);
    expect(subjectTone("")).toBe(0);
  });

  it("noma'lum fan — barqaror va oraliqda", () => {
    const tone = subjectTone("astronomiya");
    expect(tone).toBe(subjectTone("astronomiya"));
    expect(tone).toBeGreaterThanOrEqual(0);
    expect(tone).toBeLessThan(SUBJECT_TONES);
  });
});

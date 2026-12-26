import { describe, expect, it } from "vitest";
import { INTRO_MS, introLead } from "./intro";

describe("introLead", () => {
  it("faqat oldinga yuradi va oxirida nolga yetadi", () => {
    const frames = Array.from({ length: 31 }, (_, i) => introLead((INTRO_MS * i) / 30));
    frames.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(frames[i]!));
    expect(frames.at(-1)).toBe(0);
    expect(introLead(INTRO_MS * 2)).toBe(0);
  });
});

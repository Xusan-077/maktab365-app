import { describe, expect, it } from "vitest";
import { isPlayable } from "./playable";
import type { Presentation, Slide } from "./types";

const base = { slides: [], pdf_url: null, html_url: null } as unknown as Presentation;
const slide = { id: "a", type: "bullets", heading: "A", items: ["x"] } as Slide;

describe("isPlayable", () => {
  it("PDF manba: slaydlar bo'sh bo'lsa ham pdf_url bilan ko'rinadi", () => {
    expect(isPlayable({ ...base, source: "pdf", pdf_url: "https://x/a.pdf" })).toBe(true);
    expect(isPlayable({ ...base, source: "json", pdf_url: "https://x/a.pdf" })).toBe(true);
    expect(isPlayable({ ...base, source: "pdf" })).toBe(false);
  });

  it("HTML manba: html_url kerak", () => {
    expect(isPlayable({ ...base, source: "html", html_url: "https://x/a.html" })).toBe(true);
    expect(isPlayable({ ...base, source: "html" })).toBe(false);
  });

  it("kod shablon: slaydlar kerak", () => {
    expect(isPlayable({ ...base, source: "template", slides: [slide] })).toBe(true);
    expect(isPlayable({ ...base, source: "template" })).toBe(false);
  });
});

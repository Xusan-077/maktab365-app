import { describe, expect, it } from "vitest";
import { buildAiPrompt } from "./ai-prompt";
import type { SlideTypes } from "./types";

const TYPES: SlideTypes = {
  min_slides: 10,
  max_slides: 16,
  first: "title",
  last: "summary",
  sample_deck: { topic: "T", slides: [] },
  types: [
    {
      type: "title",
      stage: 1,
      background: "title",
      sample: { type: "title", title: "Mavzu" },
      fields: [
        { path: "title", kind: "text", min: 1, max: 60, required: true },
        { path: "subtitle", kind: "text", min: 1, max: 120, required: false },
      ],
    },
    {
      type: "cards_4",
      stage: 1,
      background: "content",
      sample: { type: "cards_4", title: "S", items: [{ title: "A", text: "B" }] },
      fields: [
        { path: "items", kind: "list", min: 1, max: 4, required: true },
        { path: "items.*.title", kind: "text", min: 1, max: 40, required: true },
      ],
    },
  ],
};

describe("buildAiPrompt", () => {
  it("type'lar, namunalar va limitlar API javobidan", () => {
    const prompt = buildAiPrompt(TYPES, { subject: "tarix", grade: 7, topic: "Amir Temur" });
    expect(prompt).toContain("Mavzu: Amir Temur");
    expect(prompt).toContain("10 dan 16 gacha");
    expect(prompt).toContain('Birinchi slayd "title", oxirgisi "summary"');
    expect(prompt).toContain('{"type":"cards_4","title":"S"');
    expect(prompt).toContain("- cards_4: items: 1–4 ta; items.*.title ≤ 40 belgi");
    expect(prompt).toContain("subtitle ≤ 120 belgi (ixtiyoriy)");
    expect(prompt).toContain('Faqat shu type\'lar: "title", "cards_4"');
  });
});

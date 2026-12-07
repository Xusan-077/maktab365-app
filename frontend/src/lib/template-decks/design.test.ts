import { describe, expect, it } from "vitest";
import { deckMode, designLimits, legacyLimits, limitSummary, usesNewTypes } from "./design";
import { analyzeDraft } from "./draft";
import type { PptxTemplate, SlideTypes } from "./types";

const TYPES = {
  min_slides: 10,
  max_slides: 16,
  first: "title",
  last: "summary",
  sample_deck: { topic: "T", slides: [] },
  types: [
    {
      type: "cards_4",
      stage: 1,
      background: "content",
      sample: {},
      fields: [
        { path: "items", kind: "list", min: 1, max: 4, required: true },
        { path: "items.*.title", kind: "text", min: 1, max: 40, required: true },
      ],
    },
  ],
} as unknown as SlideTypes;

const template = (kind: "legacy" | "design") => ({ kind }) as unknown as PptxTemplate;

describe("design mode", () => {
  it("yangi type'larni aniqlaydi", () => {
    expect(usesNewTypes({ slides: [{ type: "title" }, { type: "cards_4" }] })).toBe(true);
    expect(usesNewTypes({ slides: [{ type: "title" }, { type: "summary" }] })).toBe(false);
    expect(usesNewTypes(null)).toBe(false);
  });

  it("rejim shablon turidan, shablonsiz — JSON'dan", () => {
    const raw = { slides: [{ type: "cards_4" }] };
    expect(deckMode(template("design"), {})).toBe("design");
    expect(deckMode(template("legacy"), raw)).toBe("legacy");
    expect(deckMode(undefined, raw)).toBe("design");
  });

  it("limitlar API javobidan", () => {
    const limits = designLimits(TYPES);
    expect(limits("cards_4", "items.*.title")).toEqual({ min: 1, max: 40 });
    expect(limits("cards_4", "slides")).toEqual({ min: 10, max: 16 });
    expect(limits("timeline", "items")).toBeUndefined();
    expect(legacyLimits("title", "title")).toBeDefined();
  });

  it("limit qisqa ko'rinishi", () => {
    const [list, text] = TYPES.types[0].fields;
    expect(limitSummary(list)).toEqual({ kind: "count", min: 1, max: 4 });
    expect(limitSummary(text)).toEqual({ kind: "chars", min: 1, max: 40 });
  });

  it("design rejimida draft faqat tuzilmani tekshiradi", () => {
    const ok = analyzeDraft(JSON.stringify({ slides: [{ type: "cards_4" }] }), "design");
    expect(ok.status).toBe("ok");
    expect(analyzeDraft(JSON.stringify({ slides: 1 }), "design").status).toBe("invalid");
  });
});

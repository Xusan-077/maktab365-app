import { describe, expect, it } from "vitest";
import { DEMO_PRESENTATIONS } from "@/mocks/presentation-demo";

const DEMO_DECKS = Object.fromEntries(
  DEMO_PRESENTATIONS.flatMap((item) => (item.kind === "json" ? [[item.slug, item.data]] : [])),
);
import { parseDeck, parseSlide } from "./parse";

describe("parseSlide", () => {
  it("noma'lum layout xato emas — `unknown`", () => {
    expect(parseSlide({ layout: "video", src: "x" })).toEqual({
      status: "unknown",
      layout: "video",
    });
    expect(parseSlide(null)).toMatchObject({ status: "unknown" });
  });

  it("majburiy maydon yo'q — `invalid` va maydon nomi", () => {
    expect(parseSlide({ layout: "definition", heading: "Ta'rif", text: "..." })).toEqual({
      status: "invalid",
      layout: "definition",
      problems: ["term"],
    });
  });

  it("cards: 2–6 ta karta, har birida sarlavha va matn", () => {
    const card = { title: "A", text: "matn" };
    const slide = { layout: "cards", heading: "Sarlavha", cards: [card] };
    expect(parseSlide(slide)).toMatchObject({ status: "invalid", problems: ["cards"] });
    expect(parseSlide({ ...slide, cards: [card, { title: "B" }] })).toMatchObject({
      status: "invalid",
    });
    expect(parseSlide({ ...slide, cards: [card, { ...card, tag: "1370" }] })).toMatchObject({
      status: "ok",
    });
  });

  it("eski interactive/quiz turlari endi noma'lum", () => {
    expect(parseSlide({ layout: "quiz" })).toMatchObject({ status: "unknown" });
    expect(parseSlide({ layout: "interactive" })).toMatchObject({ status: "unknown" });
  });
});

describe("parseDeck", () => {
  it("tema va slaydlar tekshiriladi", () => {
    expect(() => parseDeck({ topicId: "x", theme: "art", slides: [{ layout: "end" }] })).toThrow();
    expect(() => parseDeck({ topicId: "x", theme: "math", slides: [] })).toThrow();
  });

  it.each(Object.entries(DEMO_DECKS))(
    "%s: 12 slayd, title…end, kartalar bor, interactive/quiz yo'q",
    (_, raw) => {
      const deck = parseDeck(raw);
      expect(deck.slides).toHaveLength(12);
      expect(deck.slides.every((entry) => entry.status === "ok")).toBe(true);
      const layouts = deck.slides.map((entry) =>
        entry.status === "ok" ? entry.slide.layout : null,
      );
      expect(layouts[0]).toBe("title");
      expect(layouts.at(-1)).toBe("end");
      expect(layouts).toContain("cards");
      expect(layouts).not.toContain("interactive");
      expect(layouts).not.toContain("quiz");
    },
  );

  it.each(Object.entries(DEMO_DECKS))(
    "%s: har slaydda manba (`source`) va ≤ 50 so'z (formulalar bitta so'z)",
    (_, raw) => {
      const slides = (raw as { slides: Record<string, unknown>[] }).slides;
      for (const slide of slides) {
        expect(typeof slide.source === "string" && slide.source.length > 0).toBe(true);
        expect(visibleWords(slide)).toBeLessThanOrEqual(50);
      }
    },
  );
});

/** Slaydda ko'rinadigan so'zlar: rasm, LaTeX formula va xizmat maydonlarisiz. */
function visibleWords(slide: Record<string, unknown>): number {
  const skip = new Set(["layout", "source", "image", "imageSide", "latex"]);
  const parts: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") parts.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  for (const [key, value] of Object.entries(slide)) if (!skip.has(key)) walk(value);
  return parts
    .join(" ")
    .replace(/\$[^$]*\$/g, "X")
    .split(/\s+/)
    .filter(Boolean).length;
}

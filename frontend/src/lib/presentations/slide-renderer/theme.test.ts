import { describe, expect, it } from "vitest";
import {
  CONTRAST_LARGE,
  CONTRAST_TEXT,
  contrastRatio,
  cssAlpha,
  DARK_TEXT,
  LIGHT_TEXT,
  mix,
  readable,
  withLightness,
} from "./contrast";
import { ENDING_SLIDE, endingSlide, parseDeck, toSupported, withEnding } from "./slides";
import { adaptKind, resolveTheme, type HtmlTheme, type HtmlThemeKind } from "./theme";

const kind = (style: Partial<HtmlThemeKind["style"]> = {}, surface = "FFFFFF"): HtmlThemeKind => ({
  background_url: "https://cdn/bg.webp",
  surface,
  safe_area: { left: 7, top: 9, right: 7, bottom: 9 },
  style: {
    heading_font: "Playfair Display",
    body_font: "Inter",
    text: "1F2937",
    muted: "4B5563",
    accent: "15540D",
    accent2: "249217",
    on_accent: "FFFFFF",
    card: "FFFFFF",
    card_alpha: null,
    card_text: "111111",
    card_muted: "333333",
    tone: "dark",
    heading: "",
    border: null,
    border_pt: 0,
    ...style,
  },
});

const theme = (title: HtmlThemeKind, content: HtmlThemeKind = title): HtmlTheme => ({
  version: 1,
  title,
  content,
  extra_backgrounds: [],
});

describe("contrast", () => {
  it("WCAG nisbati", () => {
    expect(contrastRatio("000000", "FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("FFFFFF", "FFFFFF")).toBe(1);
  });

  it("yetarli rang o'zgarmaydi, yetmasa to'q yoki oq tanlanadi", () => {
    expect(readable("1F2937", "FFFFFF", CONTRAST_TEXT)).toBe("1F2937");
    expect(readable("FFFFFF", "EDF3E6", CONTRAST_TEXT)).toBe(DARK_TEXT);
    expect(readable("333333", "15540D", CONTRAST_TEXT)).toBe(LIGHT_TEXT);
    // O'rta kulrang fonda ikkalasi ham 4.5 ga yetmasa — kontrastliroq qora yoki oq.
    expect(contrastRatio(readable("777777", "777777", CONTRAST_TEXT), "777777")).toBeGreaterThan(4);
  });

  it("backend formulalari bilan bir xil", () => {
    expect(mix("000000", "FFFFFF", 0.5)).toBe("808080");
    expect(withLightness("15540D", 0.18, 0.42)).toBe("15540D"); // yorqinlik 0.19 — oraliqda
    expect(withLightness("FFFFFF", 0.18, 0.42)).toBe("6B6B6B");
    expect(cssAlpha("FFFFFF", 94)).toBe("rgb(255 255 255 / 94%)");
    expect(cssAlpha("FFFFFF", null)).toBe("#FFFFFF");
  });
});

describe("resolveTheme", () => {
  it("o'qiladigan ranglar o'zgarmaydi", () => {
    const result = resolveTheme(theme(kind()));
    expect(result.fixes).toEqual([]);
    expect(result.content.colors.text).toBe("#1F2937");
    expect(result.content.colors.heading).toBe("#1F2937"); // bo'sh sarlavha rangi — `text`
    expect(result.content.background).toBe("https://cdn/bg.webp");
  });

  it("och fonda oq matn to'qlashadi (Biologiya shablonidagi kabi)", () => {
    const light = kind({ text: "FFFFFF", muted: "F0F1F3", tone: "light" }, "EDF3E6");
    const result = resolveTheme(theme(light));
    expect(result.title.colors.text).toBe(`#${DARK_TEXT}`);
    expect(result.title.colors.heading).toBe(`#${DARK_TEXT}`);
    expect(result.fixes.map((fix) => fix.role)).toContain("text");
    expect(result.fixes.every((fix) => contrastRatio(fix.to, "EDF3E6") >= CONTRAST_LARGE)).toBe(
      true,
    );
  });

  it("ikkinchi accent o'qiladigan qilinadi, lekin ogohlantirish bermaydi", () => {
    // Och accent2 oq fonda va undagi oq raqam — ikkalasi ham yetmaydi.
    const result = resolveTheme(theme(kind({ accent2: "B8E0B0" })));
    const { colors } = result.content;
    expect(result.fixes).toEqual([]);
    expect(contrastRatio(colors.accent2Text.slice(1), "FFFFFF")).toBeGreaterThanOrEqual(
      CONTRAST_LARGE,
    );
    expect(contrastRatio(colors.onAccent2.slice(1), "B8E0B0")).toBeGreaterThanOrEqual(
      CONTRAST_LARGE,
    );
  });

  it("karta ranglari ishlatilmaydi — matn faqat slayd foniga qarab tekshiriladi", () => {
    // Shablon kartasi to'q va matni oq — HTML'da karta yo'q, oq fonda to'q matn qoladi.
    const result = resolveTheme(theme(kind({ card: "000000", card_text: "FFFFFF" })));
    expect(result.fixes).toEqual([]);
    expect(result.content.colors).not.toHaveProperty("card");
  });
});

describe("parseDeck", () => {
  it("taqdimot JSON'i yoki ro'yxat", () => {
    expect(parseDeck('{"slides":[{"type":"title","title":"A"}]}')).toEqual({
      ok: true,
      slides: [{ type: "title", title: "A" }],
    });
    expect(parseDeck('[{"type":"summary","items":["a"]}]').ok).toBe(true);
  });

  it("xatolar", () => {
    expect(parseDeck("{").ok).toBe(false);
    expect(parseDeck('{"slides":[{"title":"type yo\'q"}]}')).toEqual({ ok: false, error: "shape" });
    expect(parseDeck('"matn"')).toEqual({ ok: false, error: "shape" });
  });
});

describe("toSupported", () => {
  it("noto'g'ri maydonlar bo'sh bo'ladi, renderer yiqilmaydi", () => {
    expect(toSupported({ type: "cards_4", title: 5, items: [null, { title: "A" }] })).toEqual({
      type: "cards_4",
      title: "5",
      items: [
        { title: "", text: "" },
        { title: "A", text: "" },
      ],
    });
    expect(toSupported({ type: "summary", items: "yo'q" })).toEqual({
      type: "summary",
      title: null,
      items: [],
    });
    expect(toSupported({ type: "quiz" })).toEqual({ type: "quiz", title: null, items: [] });
    expect(toSupported({ type: "table" })).toBeNull();
  });
});

describe("withEnding", () => {
  it("oxiriga yakuniy slayd (titul fonida) qo'shiladi, asl ro'yxat o'zgarmaydi", () => {
    const slides = [{ type: "title", title: "Mavzu" }];
    const deck = withEnding(slides);
    expect(deck).toHaveLength(2);
    expect(deck[1]).toEqual(ENDING_SLIDE);
    expect(slides).toHaveLength(1);
    expect(toSupported(ENDING_SLIDE)).toMatchObject({ type: "title", title: ENDING_SLIDE.title });
  });

  it("izohda sinf va dars mavzusi; JSON o'zi ending bilan tugasa ikkinchisi qo'shilmaydi", () => {
    const deck = withEnding([{ type: "title", title: "A" }], 8, " Kashfiyotlar ");
    expect(deck[1]).toMatchObject({ type: "ending", description: "8-sinf · Kashfiyotlar" });
    expect(toSupported(deck[1]!)).toMatchObject({
      type: "title",
      subtitle: "8-sinf · Kashfiyotlar",
    });
    expect(withEnding(deck, 8, "X")).toBe(deck);
    expect(endingSlide(null, "").description).toBeNull();
  });
});

describe("adaptKind", () => {
  it("to'q fonda to'q matn rangi oqqa almashadi, shrift va accent o'zgarmaydi", () => {
    const base = resolveTheme(theme(kind()));
    const dark = adaptKind(base.content, "#101820");
    expect(dark.surface).toBe("#101820");
    expect(contrastRatio(dark.colors.text, "#101820")).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.colors.heading, "#101820")).toBeGreaterThanOrEqual(3);
    expect(dark.colors.accent).toBe(base.content.colors.accent);
    expect(dark.bodyFont).toBe(base.content.bodyFont);
  });

  it("o'qiladigan rang o'zgarmaydi", () => {
    const base = resolveTheme(theme(kind()));
    expect(adaptKind(base.content, base.content.surface).colors).toEqual(base.content.colors);
  });
});

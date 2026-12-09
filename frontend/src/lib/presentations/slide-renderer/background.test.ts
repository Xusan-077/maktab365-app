import { describe, expect, it } from "vitest";
import {
  backgroundFor,
  backgroundSurface,
  backgroundTypes,
  hasSavedBackground,
  imageBackgroundTypes,
  kindOfType,
  mergeBackgrounds,
  resolveBackground,
  surfaceOfType,
  themeRefs,
  toPayload,
  type SlideBackgrounds,
  type TypeBackground,
} from "./background";

const theme = {
  title: { surface: "#101820", background: "https://cdn/title.webp" },
  content: { surface: "#FFFFFF", background: "https://cdn/content.webp" },
  extras: [{ id: "slide_3", number: 3, surface: "#336699", background: "https://cdn/s3.webp" }],
} as never;

describe("backgroundSurface (backend background_surface bilan bir xil)", () => {
  it("yo'q yoki aniqlab bo'lmaydigan fon — null", () => {
    expect(backgroundSurface(undefined, theme)).toBeNull();
    expect(
      backgroundSurface({ mode: "image", path: "images/a.webp", fit: "cover" }, theme),
    ).toBeNull();
  });

  it("shablon foni — o'z turining surface'i; rang va gradient o'rtachasi", () => {
    expect(backgroundSurface({ mode: "template", ref: "title" }, theme)).toBe("#101820");
    expect(backgroundSurface({ mode: "color", color: "#0a0b0c" }, theme)).toBe("#0A0B0C");
    expect(
      backgroundSurface({ mode: "gradient", from: "#000000", to: "#FFFFFF", angle: 90 }, theme),
    ).toBe("#808080");
  });

  it("qoraytirish qatlami yorqinlikni pasaytiradi", () => {
    const bg: TypeBackground = {
      mode: "color",
      color: "#FFFFFF",
      overlay: { color: "#000000", opacity: 1 },
    };
    expect(backgroundSurface(bg, theme)).toBe("#000000");
    expect(backgroundSurface({ ...bg, overlay: { color: "#000000", opacity: 0.5 } }, theme)).toBe(
      "#808080",
    );
  });
});

describe("resolveBackground", () => {
  it("rang, gradient va rasm uchun CSS beradi", () => {
    expect(resolveBackground({ mode: "color", color: "#112233" }, theme)?.style).toEqual({
      backgroundColor: "#112233",
    });
    const gradient = resolveBackground(
      { mode: "gradient", from: "#000000", to: "#FFFFFF", angle: 135 },
      theme,
    );
    expect(gradient?.style.backgroundImage).toBe("linear-gradient(135deg, #000000, #FFFFFF)");
    const image = resolveBackground(
      {
        mode: "image",
        path: "images/a.webp",
        url: "https://cdn/a.webp",
        fit: "contain",
        surface: "#222222",
      },
      theme,
    );
    expect(image?.style).toMatchObject({
      backgroundImage: 'url("https://cdn/a.webp")',
      backgroundSize: "contain",
      backgroundColor: "#222222",
    });
    expect(image?.surface).toBe("#222222");
  });

  it("shablon foni boshqa turning rasmini oladi", () => {
    const resolved = resolveBackground({ mode: "template", ref: "title" }, theme);
    expect(resolved?.style.backgroundImage).toBe('url("https://cdn/title.webp")');
    expect(resolved?.surface).toBe("#101820");
  });

  it("manzili yo'q rasm yoki fon yo'q — null (odatiy fon chiziladi)", () => {
    expect(resolveBackground(undefined, theme)).toBeNull();
    expect(
      resolveBackground(
        { mode: "image", path: "images/a.webp", fit: "cover", surface: "#222222" },
        theme,
      ),
    ).toBeNull();
  });

  it("nol zichlikdagi qatlam hisobga olinmaydi", () => {
    const resolved = resolveBackground(
      { mode: "color", color: "#112233", overlay: { color: "#000000", opacity: 0 } },
      theme,
    );
    expect(resolved?.overlay).toBeNull();
  });
});

describe("shablonning qo'shimcha fonlari (slide_N)", () => {
  it("rasm va yorqinlik shu slayddan olinadi", () => {
    const bg: TypeBackground = { mode: "template", ref: "slide_3" };
    expect(backgroundSurface(bg, theme)).toBe("#336699");
    expect(resolveBackground(bg, theme)?.style.backgroundImage).toBe('url("https://cdn/s3.webp")');
    expect(themeRefs(theme)).toEqual(["title", "content", "slide_3"]);
  });

  it("shablonda yo'q fon — null (odatiy fon chiziladi)", () => {
    const bg: TypeBackground = { mode: "template", ref: "slide_8" };
    expect(backgroundSurface(bg, theme)).toBeNull();
    expect(resolveBackground(bg, theme, "#FFFFFF")).toBeNull();
  });

  it("boshqa shablonga nusxalanganda yo'q fon turning odatiy foniga almashadi", () => {
    const source: SlideBackgrounds = {
      plan: { mode: "template", ref: "slide_8" },
      title: { mode: "template", ref: "slide_3" },
    };
    const merged = mergeBackgrounds({}, source, ["plan", "title"], ["title", "content", "slide_3"]);
    expect(merged.plan).toEqual({ mode: "template", ref: "content" });
    expect(merged.title).toEqual({ mode: "template", ref: "slide_3" });
  });
});

describe("surfaceOfType / kindOfType", () => {
  it("o'z foni bo'lmasa — tur fonining surface'i", () => {
    expect(kindOfType("title")).toBe("title");
    expect(kindOfType("plan")).toBe("content");
    expect(surfaceOfType("plan", theme, {})).toBe("#FFFFFF");
    expect(surfaceOfType("plan", theme, { plan: { mode: "color", color: "#000000" } })).toBe(
      "#000000",
    );
  });
});

describe("backgroundFor", () => {
  it("rangni tur foni rangidan boshlaydi, qoraytirishni saqlaydi", () => {
    const overlay = { color: "#000000", opacity: 0.3 };
    const color = backgroundFor(
      "color",
      { mode: "template", ref: "title", overlay },
      "content",
      theme,
    );
    expect(color).toEqual({ mode: "color", color: "#FFFFFF", overlay });
    const gradient = backgroundFor("gradient", undefined, "title", theme);
    expect(gradient).toMatchObject({ mode: "gradient", from: "#101820", angle: 180 });
  });

  it("shu rejimdagi mavjud qiymat saqlanadi", () => {
    const current: TypeBackground = { mode: "color", color: "#ABCDEF" };
    expect(backgroundFor("color", current, "content", theme)).toEqual(current);
  });
});

describe("mergeBackgrounds / helpers", () => {
  const source: SlideBackgrounds = {
    plan: { mode: "image", path: "images/a.webp", url: "u", fit: "cover" },
    quote: { mode: "color", color: "#000000" },
  };

  it("faqat tanlangan turlar chuqur nusxalanadi, qolganlari o'zgarmaydi", () => {
    const target: SlideBackgrounds = { title: { mode: "template", ref: "title" } };
    const merged = mergeBackgrounds(target, source, ["quote", "missing"]);
    expect(Object.keys(merged)).toEqual(["title", "quote"]);
    expect(merged.quote).not.toBe(source.quote);
    expect(merged.quote).toEqual(source.quote);
  });

  it("o'z rasmli turlar topiladi", () => {
    expect(imageBackgroundTypes(source, ["plan", "quote"])).toEqual(["plan"]);
    expect(imageBackgroundTypes(null, ["plan"])).toEqual([]);
    expect(backgroundTypes(source)).toEqual(["plan", "quote"]);
    expect(hasSavedBackground("plan", source)).toBe(true);
    expect(hasSavedBackground("plan", null)).toBe(false);
  });

  it("serverga yuborishda url tushadi va bo'sh rasm tashlanadi", () => {
    const payload = toPayload({
      ...source,
      empty: { mode: "image", path: "", fit: "cover" },
    });
    expect(payload).toEqual({
      plan: { mode: "image", path: "images/a.webp", fit: "cover" },
      quote: { mode: "color", color: "#000000" },
    });
  });
});

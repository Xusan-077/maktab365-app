import { describe, expect, it } from "vitest";
import type { TemplateDesign } from "@/lib/template-decks/types";
import { designFormValues, designPatch, templateDesignSchema } from "./template-design";

const DESIGN = {
  mode: "slides",
  title_slide: 1,
  content_slide: 5,
  slide_count: 8,
  safe_area: {
    title: { left: 10, top: 10, right: 10, bottom: 47 },
    content: { left: 10, top: 15, right: 13, bottom: 12 },
  },
  text_tone: { title: "light", content: "dark" },
  accent: "896D4D",
} as TemplateDesign;

describe("template design form", () => {
  it("API → forma → PATCH", () => {
    const values = designFormValues(DESIGN);
    expect(values.accent).toBe("#896D4D");
    expect(designPatch(values, DESIGN)).toMatchObject({
      accent: "896D4D",
      title_slide: 1,
      content_slide: 5,
      text_tone: { title: "light", content: "dark" },
    });
    expect(designPatch({ ...values, autoAccent: true }, DESIGN).accent).toBeNull();
    const layouts = designPatch(values, { ...DESIGN, mode: "layouts" });
    expect(layouts.title_slide).toBeUndefined();
  });

  it("shrift, ranglar va chegara: bo'sh — avtomatik (null)", () => {
    const values = designFormValues({
      ...DESIGN,
      heading_font: "Montserrat",
      colors: { title: {}, content: { heading: "AA0000", border: "00AA00" } },
      border_width: 2,
    } as TemplateDesign);
    expect(values.headingFont).toBe("Montserrat");
    expect(values.bodyFont).toBe("");
    expect(values.colors.content).toMatchObject({
      heading: "#AA0000",
      text: "",
      border: "#00AA00",
    });
    expect(values.borderWidth).toBe("2");

    const patch = designPatch(
      {
        ...values,
        colors: { ...values.colors, title: { ...values.colors.title, text: "#ffffff" } },
      },
      DESIGN,
    );
    expect(patch).toMatchObject({ heading_font: "Montserrat", body_font: null, border_width: 2 });
    expect(patch.colors?.title).toEqual({
      heading: null,
      text: "FFFFFF",
      card: null,
      card_text: null,
      border: null,
    });
    expect(patch.colors?.content?.heading).toBe("AA0000");
    // Eski sozlama (yangi maydonlarsiz) — hammasi avtomatik, chegara yo'q.
    const legacy = designFormValues(DESIGN);
    expect(legacy.colors.title.heading).toBe("");
    expect(legacy.borderWidth).toBe("0");
  });

  it("matn hududi kamida 20%", async () => {
    const values = designFormValues(DESIGN);
    await expect(templateDesignSchema.validate(values)).resolves.toBeTruthy();
    const bad = { ...values, content: { left: 45, top: 10, right: 40, bottom: 10 } };
    await expect(templateDesignSchema.validate(bad)).rejects.toThrow("tooSmall");
    const color = { ...values, accent: "red" };
    await expect(templateDesignSchema.validate(color)).rejects.toThrow("color");
    const textColor = {
      ...values,
      colors: { ...values.colors, content: { ...values.colors.content, text: "qizil" } },
    };
    await expect(templateDesignSchema.validate(textColor)).rejects.toThrow("color");
  });
});

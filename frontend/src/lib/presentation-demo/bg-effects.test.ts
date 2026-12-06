import { describe, expect, it } from "vitest";
import {
  BG_TEMPLATES,
  bgIntensity,
  bgTemplate,
  CONTENT_INTENSITY,
  richness,
  THEME_BG_TEMPLATE,
} from "./bg-effects";
import { DEMO_THEMES } from "./theme";

describe("bg-effects", () => {
  it("har fanning o'z, takrorlanmaydigan shabloni bor", () => {
    const templates = DEMO_THEMES.map(bgTemplate);
    for (const template of templates) expect(BG_TEMPLATES).toContain(template);
    expect(new Set(templates).size).toBe(DEMO_THEMES.length);
    expect(bgTemplate("history")).toBe(THEME_BG_TEMPLATE.history);
  });

  it("title/end to'liq kuchda, kontent slaydlari sokinroq", () => {
    expect(bgIntensity("title")).toBe(1);
    expect(bgIntensity("end")).toBe(1);
    expect(bgIntensity("cards")).toBe(CONTENT_INTENSITY);
  });

  it("richness: kontent — 0, title — 1, oralig'i chiziqli", () => {
    expect(richness(CONTENT_INTENSITY)).toBe(0);
    expect(richness(1)).toBe(1);
    expect(richness(0)).toBe(0);
    expect(richness((1 + CONTENT_INTENSITY) / 2)).toBeCloseTo(0.5);
  });
});

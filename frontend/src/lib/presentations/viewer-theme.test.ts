import { describe, expect, it } from "vitest";
import { VIEWER_THEMES, THEMES, type Palette } from "./viewer-theme";

/** WCAG nisbiy yorqinlik va kontrast. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(VIEWER_THEMES)("%s temasi", (id) => {
  it.each(["light", "dark"] as const)("%s: AA kontrast", (mode) => {
    const p: Palette = THEMES[id][mode];
    // Kartadagi matn — oddiy matn (4.5).
    expect(contrast(p.ink, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.muted, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accent, p.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p["on-accent"], p.accent)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p["on-pop"], p.pop)).toBeGreaterThanOrEqual(4.5);
    // Fondagi oq matn — faqat yirik sarlavhalar (3).
    expect(contrast(p["on-bg"], p.bg)).toBeGreaterThanOrEqual(3);
    // Ko'rgich paneli.
    expect(contrast(p["frame-ink"], p.frame)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p["frame-muted"], p.frame)).toBeGreaterThanOrEqual(4.5);
  });

  it("dark rejimda fon bir pog'ona to'q", () => {
    expect(luminance(THEMES[id].dark.bg)).toBeLessThan(luminance(THEMES[id].light.bg));
  });
});

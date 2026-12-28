import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SEASONS, type Season } from "./season";

const css = readFileSync(path.resolve("src/app/seasons.css"), "utf8");

function tokens(season: Season, dark: boolean): Record<string, string> {
  const read = (selector: string) => {
    const start = css.indexOf(`${selector} {`);
    expect(start, selector).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf("}", start));
    return Object.fromEntries(
      [...block.matchAll(/--s-([\w-]+): (#[0-9a-f]{6})/g)].map((match) => [match[1], match[2]]),
    );
  };
  const light = read(`\n[data-season-preview="${season}"]`);
  return dark
    ? { ...light, ...read(`[data-season-preview="${season}"][data-preview-theme="dark"]`) }
    : light;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const cases = SEASONS.flatMap((season) => [[season, "light"] as const, [season, "dark"] as const]);

describe.each(cases)("%s / %s: WCAG AA", (season, theme) => {
  const t = tokens(season, theme === "dark");

  it.each(["bg", "surface", "hero", "footer"])("matn, izoh va havola `%s` fonida ≥ 4.5", (bg) => {
    for (const text of ["ink", "muted", "link"]) {
      expect(contrast(t[text], t[bg]), `${text} / ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("tugma, faol band va accent matni ≥ 4.5", () => {
    for (const button of ["main", "main-hover", "main-active"]) {
      expect(contrast("#ffffff", t[button]), button).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(t.link, t.soft)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t["on-accent"], t.accent)).toBeGreaterThanOrEqual(4.5);
  });
});

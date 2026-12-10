import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cn } from "./cn";

/** Ro'yxat `globals.css` dan o'qiladi: yangi token qo'shilib `cn.ts` unutilsa, test yiqiladi. */
const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");
const tokens = (namespace: "text" | "radius") => [
  // `--text-title--line-height` kabi qo'shimchalar mos kelmaydi (`--` bor); PDF.js o'zgaruvchisi chiqarib tashlanadi.
  ...new Set(
    [...css.matchAll(new RegExp(`^\\s*--${namespace}-([a-z0-9]+(?:-[a-z0-9]+)*)\\s*:`, "gm"))]
      .map((match) => match[1])
      .filter((name) => name !== "scale-factor"),
  ),
];

const SIZES = tokens("text");
const RADII = tokens("radius");
const COLORS = ["text-muted", "text-white", "text-link", "text-ds-ink", "text-primary-600"];

describe("cn: globals.css tokenlari", () => {
  it("ro'yxat o'qildi", () => {
    expect(SIZES).toEqual(expect.arrayContaining(["display", "title", "body", "hero"]));
    expect(RADII).toEqual(expect.arrayContaining(["card", "ds", "pill", "panel"]));
  });

  describe.each(SIZES)("text-%s", (size) => {
    const token = `text-${size}`;

    it("matn rangi bilan birga yo'qolmaydi", () => {
      for (const color of COLORS) {
        expect(cn(token, color)).toBe(`${token} ${color}`);
        expect(cn(color, token)).toBe(`${color} ${token}`);
      }
    });

    it("radius tokeni bilan birga yo'qolmaydi", () => {
      expect(cn(token, "rounded-card")).toBe(`${token} rounded-card`);
    });

    it("boshqa o'lcham bilan: oxirgisi qoladi", () => {
      for (const other of ["text-sm", ...SIZES.filter((s) => s !== size).map((s) => `text-${s}`)]) {
        expect(cn(other, token)).toBe(token);
        expect(cn(token, other)).toBe(other);
      }
    });
  });

  describe.each(RADII)("rounded-%s", (radius) => {
    const token = `rounded-${radius}`;

    it("rang va o'lcham tokenlari bilan birga yo'qolmaydi", () => {
      const rest = "border border-border bg-surface text-muted text-title";
      expect(cn(token, rest)).toBe(`${token} ${rest}`);
      expect(cn(rest, token)).toBe(`${rest} ${token}`);
    });

    it("boshqa radius bilan: oxirgisi qoladi", () => {
      const others = ["rounded-none", "rounded-full", "rounded-[22px]"];
      for (const other of [
        ...others,
        ...RADII.filter((r) => r !== radius).map((r) => `rounded-${r}`),
      ]) {
        expect(cn(other, token)).toBe(token);
        expect(cn(token, other)).toBe(other);
      }
    });
  });
});

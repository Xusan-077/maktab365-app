import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn: loyiha tokenlari", () => {
  it.each(["body", "caption", "heading", "hero", "lead"])(
    "text-%s o'lcham: matn rangi bilan to'qnashmaydi",
    (size) => {
      expect(cn(`text-${size} text-muted`)).toBe(`text-${size} text-muted`);
      expect(cn(`text-muted text-${size}`)).toBe(`text-muted text-${size}`);
    },
  );

  it("yangi o'lcham boshqa o'lchamni almashtiradi", () => {
    expect(cn("text-sm text-body")).toBe("text-body");
    expect(cn("text-body text-lg")).toBe("text-lg");
  });

  it.each(["panel", "hero"])("rounded-%s boshqa radiusni almashtiradi", (radius) => {
    expect(cn(`rounded-xl rounded-${radius}`)).toBe(`rounded-${radius}`);
    expect(cn(`rounded-${radius} rounded-lg`)).toBe("rounded-lg");
  });
});

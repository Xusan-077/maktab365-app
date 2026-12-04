import { describe, expect, it } from "vitest";
import { parseRichText, plainText } from "./rich-text";

const pick = (source: string) =>
  parseRichText(source).map(({ kind, value, bold, italic }) => [kind, value, bold, italic]);

describe("parseRichText", () => {
  it("oddiy matn bitta bo'lak", () => {
    expect(pick("Salom dunyo")).toEqual([["text", "Salom dunyo", false, false]]);
  });

  it("qalin, kursiv va formula", () => {
    expect(pick("**a** — *bosh* $x^2$ son")).toEqual([
      ["text", "a", true, false],
      ["text", " — ", false, false],
      ["text", "bosh", false, true],
      ["text", " ", false, false],
      ["math", "x^2", false, false],
      ["text", " son", false, false],
    ]);
  });

  it("qalin ichida formula qalinligini saqlaydi", () => {
    expect(pick("**D = $b^2$**")).toEqual([
      ["text", "D = ", true, false],
      ["math", "b^2", true, false],
    ]);
  });

  it("formula ichidagi * va ** belgi sifatida qolmaydi", () => {
    expect(pick("$a*b$ va $c**d$")).toEqual([
      ["math", "a*b", false, false],
      ["text", " va ", false, false],
      ["math", "c**d", false, false],
    ]);
  });

  it("\\$ — oddiy dollar; yopilmagan belgilar matn bo'lib qoladi", () => {
    expect(plainText("Narx \\$5, 2 * 3 va **yopilmagan")).toBe("Narx $5, 2 * 3 va **yopilmagan");
    expect(pick("faqat $ bitta")).toEqual([["text", "faqat $ bitta", false, false]]);
  });

  it("formula ichidagi \\$ uni yopmaydi", () => {
    expect(pick("$a \\$ b$")).toEqual([["math", "a \\$ b", false, false]]);
  });
});

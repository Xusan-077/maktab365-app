/** Backend bilan umumiy kontrakt: `contracts/fixtures/template-deck-{rules,templates}.json`. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import sample from "@/presentation-templates/geografiya/sample.json";
import { TEMPLATE_IDS } from "@/presentation-templates/registry";
import { validateDeck } from "./schema";

const fixture = (name: string) =>
  JSON.parse(readFileSync(join(process.cwd(), "..", "contracts", "fixtures", name), "utf8"));

const cases = fixture("template-deck-rules.json").cases as {
  name: string;
  deck: unknown;
  errors: Record<string, string[]>;
}[];

describe("validateDeck (umumiy kontrakt)", () => {
  it.each(cases)("$name", ({ deck, errors }) => {
    const sorted = (value: Record<string, string[]>) =>
      Object.fromEntries(Object.entries(value).map(([path, codes]) => [path, [...codes].sort()]));
    expect(sorted(validateDeck(deck).errors)).toEqual(sorted(errors));
  });
});

describe("namuna va registry", () => {
  it("geografiya namunasi to'g'ri: 12 slayd, 8 tur", () => {
    const { slides, errors } = validateDeck(sample);
    expect(errors).toEqual({});
    expect(slides).toHaveLength(12);
    expect(new Set(slides.map((slide) => slide.type)).size).toBe(8);
  });

  it("shablon id'lari backend ro'yxati bilan bir xil", () => {
    expect(TEMPLATE_IDS).toEqual(fixture("template-deck-templates.json").ids);
  });
});

import { describe, expect, it } from "vitest";
import uz from "@/lib/i18n/messages/uz.json";
import { describeDeckErrors, type ErrorTranslate } from "./errors";

const messages = (uz as unknown as { templateDecks: { errors: Record<string, unknown> } })
  .templateDecks.errors;

/** next-intl'ga o'xshash minimal ICU almashtirish (faqat `{name}`). */
const t: ErrorTranslate = (key, values = {}) => {
  const raw = key
    .split(".")
    .reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
  return String(raw).replace(/\{(\w+)\}/g, (_, name) => String(values[name]));
};

describe("describeDeckErrors", () => {
  const slides = Array.from({ length: 6 }, (_, index) => ({
    type: index === 4 ? "points" : "plan",
  }));

  it("slayd raqami, turi, maydoni va limit bilan", () => {
    expect(describeDeckErrors({ "slides.4.items": ["too_many"] }, slides, t)).toEqual([
      "5-slayd: points turida items 8 tadan oshmasligi kerak",
    ]);
  });

  it("ichki maydonlar `[n]` ko'rinishida", () => {
    const [line] = describeDeckErrors({ "slides.4.items.1": ["too_long"] }, slides, t);
    expect(line).toBe("5-slayd: points turida items[2] 120 belgidan oshmasligi kerak");
  });

  it("to'plam va tur xatolari", () => {
    expect(describeDeckErrors({ slides: ["too_few"] }, slides, t)).toEqual([
      "Slaydlar soni kamida 10 ta bo'lishi kerak",
    ]);
    expect(describeDeckErrors({ "slides.0.type": ["first_must_be_title"] }, slides, t)).toEqual([
      "1-slayd: birinchi slayd title turida bo'lishi kerak (hozir: plan)",
    ]);
  });

  it("har kodning matni bor", () => {
    const codes = [
      "required",
      "too_long",
      "too_many",
      "too_few",
      "exact_count",
      "out_of_range",
      "invalid_type",
      "unknown_field",
      "unknown_type",
      "type_required",
      "first_must_be_title",
      "last_must_be_summary",
      "row_length_mismatch",
    ]; // fmt: skip
    for (const code of codes) expect(messages[code], code).toBeTypeOf("string");
    for (const code of ["too_few", "too_many", "invalid_type", "required"]) {
      expect((messages.deck as Record<string, string>)[code], `deck.${code}`).toBeTypeOf("string");
    }
  });
});

import { describe, expect, it } from "vitest";
import { wordReturnPath } from "@/lib/utils/routes";

describe("natijadan «sozlamalarga qaytish»", () => {
  it("tasodifiy o'yin — /games dagi sozlama oynasi", () => {
    expect(wordReturnPath({ language: "en", levels: ["A1", "A2"], mode: "scramble" })).toBe(
      "/games?til=en",
    );
  });

  it("to'plam o'yini — shu darajaning to'plamlari", () => {
    expect(wordReturnPath({ language: "ru", levels: ["B1"], sets: [2], mode: "mixed" })).toBe(
      "/games?til=ru&daraja=b1&tur=mixed",
    );
  });
});

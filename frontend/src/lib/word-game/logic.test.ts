import { describe, expect, it } from "vitest";
import {
  blankCount,
  composeAnswer,
  findTile,
  isAccepted,
  normalizeWord,
  speedBonus,
} from "./logic";

describe("so'z o'yini mantiqi", () => {
  it("registr, ё/е va apostrof farqsiz", () => {
    expect(normalizeWord("  Ёлка ")).toBe("елка");
    expect(isAccepted(["мёд"], "МЕД")).toBe(true);
    expect(isAccepted(["don't"], "Don’t")).toBe(true);
  });

  it("defisli so'z: andozadagi belgilar joyida qoladi", () => {
    const pattern = [null, null, null, "-", null, null, null, null, null];
    expect(composeAnswer(pattern, [..."icecream"])).toBe("ice-cream");
    expect(blankCount(pattern)).toBe(8);
  });

  it("muqobil javob ham to'g'ri, boshqasi — yo'q", () => {
    expect(isAccepted(["bat", "bit"], composeAnswer(["b", null, "t"], ["i"]))).toBe(true);
    expect(isAccepted(["bat", "bit"], composeAnswer(["b", null, "t"], ["u"]))).toBe(false);
    expect(isAccepted(["bat"], composeAnswer(["b", null, "t"], []))).toBe(false);
  });

  it("klaviatura: takror harflarda navbatdagi bo'sh plitka", () => {
    const tiles = ["p", "l", "p", "ё"];
    expect(findTile(tiles, [], "P")).toBe(0);
    expect(findTile(tiles, [0], "p")).toBe(2);
    expect(findTile(tiles, [0, 2], "p")).toBe(-1);
    expect(findTile(tiles, [], "е")).toBe(3);
  });

  it("tez javob bonusi — vaqtning birinchi yarmida", () => {
    expect(speedBonus(15_000)).toBe(5);
    expect(speedBonus(16_000)).toBe(0);
  });
});

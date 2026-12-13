import { describe, expect, it } from "vitest";
import { MAX_LEVEL, rankOf, xpForLevel } from "./ranks";

describe("rankOf", () => {
  it.each([
    [0, 1, "bronze", 1],
    [99, 1, "bronze", 1],
    [100, 2, "bronze", 2],
    [299, 2, "bronze", 2],
    [300, 3, "bronze", 3],
    [600, 4, "silver", 1],
    [52_799, 32, "legend", 2],
    [52_800, 33, "legend", 3],
    [999_999, 33, "legend", 3],
  ])("%i XP — %i-daraja (%s %i)", (xp, level, tier, division) => {
    expect(rankOf(xp)).toMatchObject({ level, tier, division });
  });

  it("keyingi darajagacha ulush; eng yuqorisida keyingisi yo'q", () => {
    expect(rankOf(200)).toMatchObject({ nextXp: 300, percent: 50 });
    expect(rankOf(xpForLevel(MAX_LEVEL))).toMatchObject({ nextXp: null, percent: 100 });
  });
});

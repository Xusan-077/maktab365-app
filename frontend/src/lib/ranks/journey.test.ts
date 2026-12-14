import { describe, expect, it } from "vitest";
import {
  journeyPercent,
  levelState,
  MAX_LEVEL,
  MAX_XP,
  RANK_TIERS,
  TIER_RANGES,
  tierRange,
  xpForLevel,
} from "./ranks";
import { planXp, questionsFor, XP_AFTER_MISTAKE, xpOf } from "./xp-rules";

describe("tierRange", () => {
  it("bronza: 1–3 darajalar, 0 dan kumush boshlanishigacha", () => {
    const range = tierRange("bronze");
    expect(range.levels.map((r) => r.level)).toEqual([1, 2, 3]);
    expect(range.fromXp).toBe(0);
    expect(range.toXp).toBe(xpForLevel(4));
  });

  it("oxirgi unvonda yuqori chegara yo'q", () => {
    const range = tierRange("legend");
    expect(range.levels.at(-1)!.level).toBe(MAX_LEVEL);
    expect(range.toXp).toBeNull();
  });

  it("barcha unvonlar ketma-ket, bo'shliqsiz", () => {
    expect(TIER_RANGES).toHaveLength(RANK_TIERS.length);
    for (let i = 1; i < TIER_RANGES.length; i += 1) {
      expect(TIER_RANGES[i]!.fromXp).toBe(TIER_RANGES[i - 1]!.toXp);
    }
  });
});

describe("levelState", () => {
  it("o'tilgan, joriy va qulf", () => {
    const xp = xpForLevel(5) + 1;
    expect(levelState(4, xp)).toBe("done");
    expect(levelState(5, xp)).toBe("current");
    expect(levelState(6, xp)).toBe("locked");
  });
});

describe("journeyPercent", () => {
  it("0 dan 100 gacha, chegaralangan", () => {
    expect(journeyPercent(0)).toBe(0);
    expect(journeyPercent(-10)).toBe(0);
    expect(journeyPercent(MAX_XP)).toBe(100);
    expect(journeyPercent(MAX_XP * 2)).toBe(100);
  });
});

describe("xp-rules", () => {
  it("kalkulyator qiyinlik bo'yicha qo'shadi", () => {
    expect(planXp({ easy: 2, medium: 1, hard: 1, retry: 2 })).toBe(
      20 + 15 + 20 + 2 * XP_AFTER_MISTAKE,
    );
    expect(planXp({ easy: -3, medium: 0, hard: 0, retry: 0 })).toBe(0);
  });

  it("kerakli savollar soni yuqoriga yaxlitlanadi", () => {
    expect(questionsFor(25, "easy")).toBe(3);
    expect(questionsFor(0, "hard")).toBe(0);
    expect(xpOf("retry")).toBe(5);
  });
});

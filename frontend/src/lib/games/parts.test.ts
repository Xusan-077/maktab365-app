import { describe, expect, it } from "vitest";
import { partCount, partRange } from "./parts";

describe("savollar to'plamlari", () => {
  it("to'plamlar soni: har to'plamda `needed` ta, qoldiq kam bo'lsa alohida emas", () => {
    expect(partCount(21, 21)).toBe(1);
    expect(partCount(24, 21)).toBe(1); // qoldiq 3 — alohida to'plam bo'lmaydi
    expect(partCount(25, 21)).toBe(2);
    expect(partCount(40, 21)).toBe(2);
    expect(partCount(40, 7)).toBe(6); // 5 × 7 + 5
    expect(partCount(8, 12)).toBe(1);
  });

  it("backend chegarasi (40) dan oshganda ham 40 ta savoldan bo'linadi", () => {
    expect(partCount(100, 20)).toBe(2);
  });

  it("to'plam oralig'i", () => {
    expect(partRange(1, 21, 40)).toEqual({ from: 1, to: 21 });
    expect(partRange(2, 21, 40)).toEqual({ from: 22, to: 40 });
  });
});

import { describe, expect, it } from "vitest";
import { shuffledOrder, tryMatch } from "./match";

describe("match", () => {
  it("aralashtirish aniqlovchi, to'liq va asl tartibdan farqli", () => {
    for (const n of [2, 3, 4, 5, 6]) {
      for (const seed of ["a", "juftlar", "slayd-7", "q"]) {
        const order = shuffledOrder(n, seed);
        expect(order).toEqual(shuffledOrder(n, seed));
        expect([...order].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(order).not.toEqual(Array.from({ length: n }, (_, i) => i));
      }
    }
    expect(shuffledOrder(1, "a")).toEqual([0]);
  });

  it("to'g'ri juft qulflanadi, xato tanlovni bekor qiladi", () => {
    const start = { matched: new Set<number>(), selectedTerm: 1 };
    const ok = tryMatch(start, 1);
    expect(ok.result).toBe("matched");
    expect([...ok.state.matched]).toEqual([1]);
    expect(ok.state.selectedTerm).toBeNull();
    const bad = tryMatch(start, 2);
    expect(bad.result).toBe("wrong");
    expect(bad.state.selectedTerm).toBeNull();
    expect(tryMatch({ matched: new Set(), selectedTerm: null }, 0).result).toBeNull();
  });
});

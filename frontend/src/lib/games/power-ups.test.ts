import { describe, expect, it } from "vitest";
import { makeBoxes, isBoxBoard, setBoxPower } from "./box";
import {
  applyPower,
  BAD_POWERS,
  GOOD_POWERS,
  isGoodPower,
  isPowerUseful,
  pickPower,
  powerTargets,
  powerTileCount,
  scoreDiffs,
} from "./power-ups";
import type { TeamResult } from "./scoring";

const teams = (...scores: number[]): TeamResult[] =>
  scores.map((score, i) => ({ name: `T${i}`, score, correct: 0, total: 0 }));
const values = (list: TeamResult[]) => list.map((team) => team.score);

/** Ketma-ket qiymatlar beradigan "tasodif". */
const seq = (...items: number[]) => {
  let i = 0;
  return () => items[i++ % items.length];
};

describe("maxsus qutilar soni va joyi", () => {
  it("jami qutilarning ~har 4 tasidan bittasi, 5 tadan kam qutida yo'q", () => {
    expect(powerTileCount(4)).toBe(0);
    expect(powerTileCount(8)).toBe(1);
    expect(powerTileCount(12)).toBe(2);
    expect(powerTileCount(16)).toBe(3);
    expect(powerTileCount(24)).toBe(3);
  });

  it("jami tanlangan son; savollar tartibda, maxsus qutilar savolsiz", () => {
    const boxes = makeBoxes(16, seq(0.13, 0.7, 0.42, 0.9, 0.05));
    expect(boxes).toHaveLength(16);
    expect(boxes.filter((box) => box.question === null)).toHaveLength(3);
    expect(boxes.flatMap((box) => (box.question === null ? [] : [box.question]))).toEqual(
      Array.from({ length: 13 }, (_, i) => i),
    );
  });

  it("karta faqat bir marta biriktiriladi; saqlangan to'r tekshiriladi", () => {
    const boxes = makeBoxes(8, () => 0);
    const cell = boxes.findIndex((box) => box.question === null);
    const once = setBoxPower(boxes, cell, "gift");
    expect(setBoxPower(once, cell, "bomb")[cell].power).toBe("gift");
    expect(isBoxBoard(once)).toBe(true);
    expect(isBoxBoard([{ question: null, result: null, power: "nope" }])).toBe(false);
    expect(isBoxBoard([{ kind: "bonus", question: 0, result: null }])).toBe(false);
  });
});

describe("pickPower", () => {
  it("yetakchi jamoaga jarima, orqadagiga bonus ehtimoli ko'proq", () => {
    expect(isGoodPower(pickPower(teams(40, 10), 0, seq(0.6, 0)))).toBe(false);
    expect(isGoodPower(pickPower(teams(10, 40), 0, seq(0.6, 0)))).toBe(true);
    // Teng holatda 50/50.
    expect(isGoodPower(pickPower(teams(10, 10), 0, seq(0.6, 0)))).toBe(true);
  });

  it("befoyda karta tushmaydi: 0 ballda bomba/saxiylik yo'q, bitta jamoada almashuv yo'q", () => {
    for (let r = 0; r < 1; r += 0.05) {
      const power = pickPower(teams(0), 0, seq(0.1, r));
      expect(["bomb", "heart", "swap", "rocket", "banana", "storm", "magnet"]).not.toContain(power);
    }
  });

  it("har guruhdagi har karta tushishi mumkin", () => {
    const seen = new Set<string>();
    const scores = teams(20, 30, 10);
    for (let r = 0; r < 1; r += 0.01) {
      seen.add(pickPower(scores, 0, seq(0.1, r)));
      seen.add(pickPower(scores, 0, seq(0.9, r)));
    }
    expect([...seen].sort()).toEqual([...GOOD_POWERS, ...BAD_POWERS].sort());
  });
});

describe("applyPower", () => {
  it("xazina, sovg'a, bomba (0 dan pastga tushmaydi), bo'sh quti", () => {
    expect(values(applyPower(teams(5, 0), 0, "treasure"))).toEqual([55, 0]);
    expect(values(applyPower(teams(5, 0), 0, "gift"))).toEqual([20, 0]);
    expect(values(applyPower(teams(5, 0), 0, "bomb"))).toEqual([0, 0]);
    expect(values(applyPower(teams(5, 7), 0, "empty"))).toEqual([5, 7]);
  });

  it("bo'ron boshqa jamoalardan 15 ball oladi", () => {
    expect(values(applyPower(teams(5, 30, 10), 0, "storm"))).toEqual([5, 15, 0]);
  });

  it("raketa — yetakchi bilan, banan — oxirgi bilan almashadi", () => {
    expect(values(applyPower(teams(10, 40, 25), 0, "rocket"))).toEqual([40, 10, 25]);
    expect(values(applyPower(teams(30, 40, 5), 0, "banana"))).toEqual([5, 40, 30]);
    // Allaqachon birinchi bo'lsa — o'zgarmaydi.
    expect(values(applyPower(teams(50, 40), 0, "rocket"))).toEqual([50, 40]);
  });

  it("almashuv, magnit va saxiylik tanlangan jamoa va ball bilan", () => {
    expect(values(applyPower(teams(10, 30), 0, "swap", { target: 1 }))).toEqual([30, 10]);
    expect(values(applyPower(teams(10, 30), 0, "magnet", { target: 1, amount: 20 }))).toEqual([
      30, 10,
    ]);
    // Mavjud balldan ko'p olinmaydi/berilmaydi.
    expect(values(applyPower(teams(10, 5), 0, "magnet", { target: 1, amount: 25 }))).toEqual([
      15, 0,
    ]);
    expect(values(applyPower(teams(10, 5), 0, "heart", { target: 1, amount: 25 }))).toEqual([
      0, 15,
    ]);
    // Nishonsiz — hech narsa.
    expect(values(applyPower(teams(10, 5), 0, "swap"))).toEqual([10, 5]);
  });

  it("nishonlar va foydalilik", () => {
    expect(powerTargets(teams(10, 0, 5), 0, "magnet")).toEqual([2]);
    expect(powerTargets(teams(10, 10, 5), 0, "swap")).toEqual([2]);
    expect(isPowerUseful(teams(10, 10), 0, "swap")).toBe(false);
  });

  it("scoreDiffs faqat o'zgarganlarni beradi", () => {
    const before = teams(10, 30, 0);
    expect(scoreDiffs(before, applyPower(before, 0, "storm"))).toEqual([{ team: 1, points: -15 }]);
  });
});

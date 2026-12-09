import { beforeEach, describe, expect, it } from "vitest";
import type { Puzzle } from "@/lib/word-game/api";
import { useWordGameStore, type WordGameSettings } from "./word-game.store";

const settings: WordGameSettings = {
  language: "en",
  levels: ["A1"],
  mode: "scramble",
  count: 10,
  teamNames: ["Bir", "Ikki"],
};

const items = [1, 2, 3].map((n) => ({ id: String(n) })) as Puzzle[];
const state = () => useWordGameStore.getState();

describe("so'z o'yini holati", () => {
  beforeEach(() => state().start(settings, items));

  it("jamoalar navbat bilan; tez javobga bonus; takroriy javob e'tiborsiz", () => {
    state().submit("correct");
    state().submit("correct");
    expect(state().teams[0]).toMatchObject({ score: 15, correct: 1, total: 1 });
    state().next();
    state().submit("wrong");
    expect(state().teams[1]).toMatchObject({ score: 0, correct: 0, total: 1 });
  });

  it("o'qituvchi faqat xato javobni to'g'ri deb hisoblaydi (bir marta, bonussiz)", () => {
    state().submit("timeout");
    state().override();
    expect(state().teams[0].score).toBe(0);
    state().next();
    state().submit("wrong");
    state().override();
    state().override();
    expect(state().teams[1]).toMatchObject({ score: 10, correct: 1, total: 1 });
    expect(state().results[1].outcome).toBe("correct");
  });

  it("javobsiz keyingiga o'tilmaydi; oxirgi so'zdan keyin tugaydi", () => {
    state().next();
    expect(state().index).toBe(0);
    for (let n = 0; n < items.length; n++) {
      state().submit("timeout");
      state().next();
    }
    expect(state().finished).toBe(true);
    expect(state().results).toHaveLength(3);
  });
});

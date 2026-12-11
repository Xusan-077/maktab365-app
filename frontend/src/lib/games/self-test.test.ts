import { describe, expect, it } from "vitest";
import type { GameQuestion } from "./api";
import { summarizeSelfTest } from "./self-test";

const question = (id: string) =>
  ({ id, text: { uz: id }, image: null, options: [], answer_token: id }) as unknown as GameQuestion;

describe("summarizeSelfTest", () => {
  it("to'g'ri javoblar, foiz va xatolar savollar tartibida", () => {
    const questions = [question("a"), question("b"), question("c")];
    const summary = summarizeSelfTest(questions, [
      { questionId: "c", chosenId: "x", correctId: "y" },
      { questionId: "a", chosenId: "o1", correctId: "o1" },
      { questionId: "b", chosenId: "o2", correctId: "o3" },
    ]);
    expect(summary.correct).toBe(1);
    expect(summary.total).toBe(3);
    expect(summary.percent).toBe(33);
    expect(summary.mistakes.map((item) => item.question.id)).toEqual(["b", "c"]);
  });

  it("savolsiz — 0%", () => {
    expect(summarizeSelfTest([], [])).toMatchObject({ correct: 0, total: 0, percent: 0 });
  });
});

import type { GameQuestion } from "./api";

/** Mavzu panelidagi o'z-o'zini tekshirish testi: savollar soni. */
export const SELF_TEST_COUNT = 10;

/** Bitta javob: tanlangan va to'g'ri variant id'lari. */
export interface SelfTestAnswer {
  questionId: string;
  chosenId: string;
  correctId: string;
}

export interface SelfTestMistake {
  question: GameQuestion;
  chosenId: string;
  correctId: string;
}

export interface SelfTestSummary {
  correct: number;
  total: number;
  /** 0–100, butun son. */
  percent: number;
  mistakes: SelfTestMistake[];
}

/** Natija: to'g'ri javoblar soni, foiz va xatolar (savollar tartibida). */
export function summarizeSelfTest(
  questions: GameQuestion[],
  answers: SelfTestAnswer[],
): SelfTestSummary {
  const byId = new Map(answers.map((answer) => [answer.questionId, answer]));
  const mistakes: SelfTestMistake[] = [];
  let correct = 0;
  for (const question of questions) {
    const answer = byId.get(question.id);
    if (!answer) continue;
    if (answer.chosenId === answer.correctId) correct += 1;
    else mistakes.push({ question, chosenId: answer.chosenId, correctId: answer.correctId });
  }
  const total = questions.length;
  return {
    correct,
    total,
    percent: total === 0 ? 0 : Math.round((correct / total) * 100),
    mistakes,
  };
}

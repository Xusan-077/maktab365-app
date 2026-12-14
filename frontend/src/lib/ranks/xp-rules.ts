/** XP qoidalari — backend `apps/learning/services/quiz.py` bilan bir xil. Har savol XP'si bir marta beriladi. */
export const XP_BY_DIFFICULTY = { easy: 10, medium: 15, hard: 20 } as const;
/** Avval xato qilingan savol keyin to'g'ri yechilsa (testda yoki «Xatolarim»da). */
export const XP_AFTER_MISTAKE = 5;

export type XpSource = keyof typeof XP_BY_DIFFICULTY | "retry";

export const XP_SOURCES: readonly XpSource[] = ["easy", "medium", "hard", "retry"];

export const xpOf = (source: XpSource) =>
  source === "retry" ? XP_AFTER_MISTAKE : XP_BY_DIFFICULTY[source];

/** `need` XP uchun eng kamida nechta savol kerak (`source` turidagi). */
export const questionsFor = (need: number, source: XpSource) =>
  Math.max(0, Math.ceil(need / xpOf(source)));

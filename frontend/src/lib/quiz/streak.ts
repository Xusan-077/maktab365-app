/** Oxiridan ketma-ket to'g'ri javoblar soni. */
export function streakOf(answers: readonly boolean[]): number {
  let count = 0;
  while (count < answers.length && answers[answers.length - 1 - count]) count += 1;
  return count;
}

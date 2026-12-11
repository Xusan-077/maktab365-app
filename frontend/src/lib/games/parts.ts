import type { GameQuestion, GameTopic } from "./api";
import { getGamesApi } from "./api";
import { QUESTION_POOL_LIMIT, questionsNeeded, type GameId } from "./config";
import { fetchGameQuestions, isTeacherTopic } from "./teacher";

/** Oxirgi to'plamda shundan kam savol qolsa, alohida to'plam bo'lmaydi (o'yin mazmunsiz bo'lib qoladi). */
export const MIN_PART_QUESTIONS = 4;

const poolSize = (total: number) => Math.min(Math.max(0, total), QUESTION_POOL_LIMIT);

/**
 * Mavzu savollari nechta to'plamga bo'linadi: har to'plamda `needed` ta savol (Sirli qutida
 * maxsus qutilarsiz). Qoldiq `MIN_PART_QUESTIONS` dan kam bo'lsa, alohida to'plam bo'lmaydi.
 */
export function partCount(total: number, needed: number): number {
  const pool = poolSize(total);
  if (needed <= 0) return 1;
  const full = Math.floor(pool / needed);
  const rest = pool - full * needed;
  return Math.max(1, full + (rest >= MIN_PART_QUESTIONS ? 1 : 0));
}

/** To'plamdagi savollar oralig'i (1 dan): masalan, 2-to'plam 21 ta bilan — 22–42. */
export function partRange(part: number, needed: number, total: number) {
  return { from: (part - 1) * needed + 1, to: Math.min(part * needed, poolSize(total)) };
}

function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/**
 * `part`-to'plam savollari. To'plam bitta bo'lsa — mavzudan tasodifiy `needed` ta. Bir nechta bo'lsa,
 * butun to'plam (≤ `QUESTION_POOL_LIMIT`) id tartibida bo'linadi, shuning uchun to'plamlar
 * kesishmaydi; to'plam ichida savollar aralashtiriladi.
 */
export async function loadPartQuestions(
  topic: GameTopic,
  game: GameId,
  questionCount: number,
  part: number,
): Promise<GameQuestion[]> {
  const needed = questionsNeeded(questionCount, game);
  if (partCount(topic.question_count, needed) === 1) return fetchGameQuestions(topic, needed);
  const all = await fetchGameQuestions(topic, poolSize(topic.question_count));
  const sorted = [...all].sort((a, b) => a.id.localeCompare(b.id));
  return shuffle(sorted.slice((part - 1) * needed, part * needed));
}

/** Server sessiyasi (faqat statistika): xatosi o'yinni to'xtatmaydi, ustoz o'yinida yo'q. */
export function openGameSession(
  game: GameId,
  topic: GameTopic,
  signedIn: boolean,
): Promise<string | null> {
  if (!signedIn || isTeacherTopic(topic.slug)) return Promise.resolve(null);
  return getGamesApi()
    .startSession(game, topic.slug)
    .then(
      (session) => session.session_id,
      () => null,
    );
}

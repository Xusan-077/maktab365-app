import type { GameQuestion, GameTopic } from "@/lib/games/api";
import { getGamesApi } from "@/lib/games/api";
import { ROUTES } from "@/lib/utils/routes";
import { getTeacherGamesApi } from "@/lib/teacher-games/api";
import type { TeacherGameSummary } from "@/lib/teacher-games/types";

/**
 * Ustoz o'yini admin o'yin komponentlarida (`components/games/*`) «mavzu» sifatida o'ynaladi:
 * `useGameStore` ga sintetik `GameTopic` yoziladi, slug'i `ustoz~<o'yin id>`. O'yin turi
 * (quti/charx/arqon) mavzuga bog'liq emas — o'ynashda tanlanadi, savollar hamma turda bir xil.
 * Slug id'ni saqlaydi, shuning uchun «qayta o'ynash» modali va natija sahifasi qo'shimcha
 * holatsiz ustoz o'yinini taniydi. Admin mavzu slug'lari bunday ko'rinishda bo'lmaydi.
 */
const SLUG_PREFIX = "ustoz~";
/** Javob tokeni prefiksi (backend `teacher_games.services.TOKEN_PREFIX` bilan bir xil). */
const TOKEN_PREFIX = "tg.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface TeacherTopicRef {
  id: string;
}

export const teacherTopicSlug = (id: string) => `${SLUG_PREFIX}${id}`;

export function parseTeacherTopicSlug(slug: string | null | undefined): TeacherTopicRef | null {
  if (!slug?.startsWith(SLUG_PREFIX)) return null;
  const id = slug.slice(SLUG_PREFIX.length);
  return UUID.test(id) ? { id } : null;
}

export const isTeacherTopic = (slug: string | null | undefined) =>
  parseTeacherTopicSlug(slug) !== null;

/** Ustoz o'yini → o'yin mavzusi (grade/fan yo'q: shaxsiy, erkin mavzu). */
export function teacherGameTopic(
  game: Pick<TeacherGameSummary, "id" | "title" | "question_count">,
): GameTopic {
  return {
    id: game.id,
    slug: teacherTopicSlug(game.id),
    kind: "free",
    title: game.title,
    subject: null,
    grade: 0,
    textbook: null,
    question_count: game.question_count,
    chapter_level: null,
    parent_chapter: null,
  };
}

/** O'yinni boshlash: ustoz o'yinida savollar ustoz API'sidan keladi. */
export async function fetchGameQuestions(topic: GameTopic, count: number): Promise<GameQuestion[]> {
  const ref = parseTeacherTopicSlug(topic.slug);
  if (ref) return (await getTeacherGamesApi().play(ref.id, count)).questions;
  return (await getGamesApi().questions(topic.slug, count)).questions;
}

/** Javobni tekshirish: token prefiksiga qarab ustoz yoki umumiy o'yin API'siga. */
export function checkGameAnswer(answerToken: string, optionId: string) {
  return answerToken.startsWith(TOKEN_PREFIX)
    ? getTeacherGamesApi().check(answerToken, optionId)
    : getGamesApi().check(answerToken, optionId);
}

/** O'yindan chiqish manzili: ustoz o'yini — «O'yinlarim», qolgani — ochiq o'yinlar sahifasi. */
export const gameExitHref = (topicSlug: string | null | undefined) =>
  isTeacherTopic(topicSlug) ? ROUTES.teacherGames : ROUTES.games;

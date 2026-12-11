import { powerTileCount } from "./power-ups";

/**
 * Interaktiv o'yinlar: turlari, jamoalar va savollar soni. O'yin id'si marshrutda ham, backend
 * `game_type` da ham bir xil (`/games/<mavzu>/sirli-quti`).
 */
export const GAME_IDS = ["sirli-quti", "omad-charhi", "arqon-tortish"] as const;
export type GameId = (typeof GAME_IDS)[number];

export const isGameId = (value: unknown): value is GameId =>
  typeof value === "string" && (GAME_IDS as readonly string[]).includes(value);

/** i18n kaliti (`games.list.<key>`) va rang tokeni (`--color-game-<key>-*`). */
export const GAME_KEYS: Record<GameId, "box" | "wheel" | "rope"> = {
  "sirli-quti": "box",
  "omad-charhi": "wheel",
  "arqon-tortish": "rope",
};

export const TEAM_COUNTS = [1, 2, 3] as const;
export type TeamCount = (typeof TEAM_COUNTS)[number];

/** O'yinda ruxsat etilgan jamoalar soni: arqon tortishda faqat 2. */
export const GAME_TEAM_COUNTS: Record<GameId, readonly TeamCount[]> = {
  "sirli-quti": [1, 2, 3],
  "omad-charhi": [1, 2, 3],
  "arqon-tortish": [2],
};

export const defaultTeamCount = (game: GameId): TeamCount =>
  GAME_TEAM_COUNTS[game].includes(2) ? 2 : GAME_TEAM_COUNTS[game][0];

/** Jamoa ranglari tartibda: ko'k, qizil, yashil (`--color-team-*`). */
export const TEAM_COLORS = ["blue", "red", "green"] as const;
export type TeamColor = (typeof TEAM_COLORS)[number];

export const QUESTION_COUNTS = [8, 12, 16, 24] as const;
/** Bitta o'yinda eng ko'p savol (Sirli qutida — eng ko'p quti, maxsuslari bilan). */
export const MAX_GAME_QUESTIONS = QUESTION_COUNTS[QUESTION_COUNTS.length - 1];
export const DEFAULT_QUESTION_COUNT = 16;

/** Backend bitta so'rovda eng ko'pi bilan shuncha savol beradi (`GAMES_MAX_COUNT`); to'plamlar shundan bo'linadi. */
export const QUESTION_POOL_LIMIT = 40;

/**
 * Tanlangan son uchun kerakli savollar: Sirli qutida son — qutilar jami, maxsus (bonus/jarima)
 * qutilar savol talab qilmaydi (24 quti → 21 savol); boshqa o'yinlarda — sonning o'zi.
 */
export const questionsNeeded = (count: number, game?: GameId) =>
  game === "sirli-quti" ? count - powerTileCount(count) : count;

/** Mavzudagi savollarga sig'maydigan variantlar tanlab bo'lmaydi. */
export const availableCounts = (questionCount: number, game?: GameId) =>
  QUESTION_COUNTS.filter((count) => questionsNeeded(count, game) <= questionCount);

/** Tanlangan son mavzuga sig'masa — eng kattasi sig'adigani (standart 16). */
export const fitQuestionCount = (wanted: number, questionCount: number, game?: GameId) => {
  const available = availableCounts(questionCount, game);
  if (available.includes(wanted as (typeof QUESTION_COUNTS)[number])) return wanted;
  return available.at(-1) ?? QUESTION_COUNTS[0];
};

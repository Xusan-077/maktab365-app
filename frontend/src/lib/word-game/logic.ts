/**
 * «So'z o'yini» mantiqi (sof funksiyalar). Topshiriqlarni (aralashtirish, harf olib tashlash) backend
 * tayyorlaydi (`apps/vocabulary/words.py`); bu yerda — javobni yig'ish, tekshirish va ball.
 */

export const WORD_LANGUAGES = ["en", "ru"] as const;
export type WordLanguage = (typeof WORD_LANGUAGES)[number];
export const WORD_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type WordLevel = (typeof WORD_LEVELS)[number];
export const WORD_MODES = ["scramble", "missing"] as const;
export type WordMode = (typeof WORD_MODES)[number];
/** To'plam o'yinida «aralash» ham bor: har so'z turi tasodifiy. */
export const WORD_ROUND_MODES = [...WORD_MODES, "mixed"] as const;
export type WordRoundMode = (typeof WORD_ROUND_MODES)[number];
/** To'plam o'yinidagi taymer tanlovi (soniya); 0 — taymersiz. */
export const WORD_TIMER_OPTIONS = [0, 15, 30, 60] as const;
/** Bitta o'yinda birlashtirish mumkin bo'lgan to'plamlar. */
export const WORD_MAX_SETS = 2;
export const WORD_COUNTS = [10, 20, 30] as const;
/** Har bir so'zga soniya. */
export const WORD_TIMER = 30;
/** 1 — yakka, 2–4 — jamoalar navbat bilan. */
export const WORD_TEAM_COUNTS = [1, 2, 3, 4] as const;
export const WORD_TEAM_COLORS = ["blue", "red", "green", "purple"] as const;

export const WORD_POINTS = 10;
export const SPEED_BONUS = 5;

/** Taqqoslash kaliti (backend `words.normalize` bilan bir xil): registr va ё/е farqsiz. */
export function normalizeWord(value: string): string {
  return value
    .normalize("NFC")
    .replace(/[’‘ʼʻ`´]/g, "'")
    .replace(/[‐‑‒–—−]/g, "-")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/ё/g, "е");
}

export const isLetter = (char: string) => /^\p{L}$/u.test(char);

export const blankCount = (pattern: readonly (string | null)[]) =>
  pattern.filter((char) => char === null).length;

/** Andozadagi bo'sh kataklar harflar bilan tartibda to'ldiriladi (yetmagani bo'sh qoladi). */
export function composeAnswer(
  pattern: readonly (string | null)[],
  letters: readonly string[],
): string {
  let next = 0;
  return pattern.map((char) => char ?? letters[next++] ?? "").join("");
}

export function isAccepted(accepted: readonly string[], answer: string): boolean {
  const key = normalizeWord(answer);
  return accepted.some((word) => normalizeWord(word) === key);
}

/** Klaviaturadan harf: shu harfli, hali ishlatilmagan birinchi plitka (yo'q bo'lsa -1). */
export function findTile(tiles: readonly string[], used: readonly number[], char: string): number {
  const key = normalizeWord(char);
  return tiles.findIndex((tile, index) => !used.includes(index) && normalizeWord(tile) === key);
}

/** Tez javob: vaqtning yarmidan ko'pi qolgan bo'lsa (taymersiz o'yinda bonus yo'q). */
export function speedBonus(elapsedMs: number, timer: number = WORD_TIMER): number {
  return elapsedMs <= (timer / 2) * 1000 ? SPEED_BONUS : 0;
}

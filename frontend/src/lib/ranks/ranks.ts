/** Unvonlar: 11 ta, har birida 3 bo'lim — 33 daraja. XP barcha fanlardan umumiy. */

export const RANK_TIERS = [
  "bronze",
  "silver",
  "gold",
  "platinum",
  "emerald",
  "ruby",
  "sapphire",
  "diamond",
  "master",
  "grandmaster",
  "legend",
] as const;

export type RankTier = (typeof RANK_TIERS)[number];
export type RankDivision = 1 | 2 | 3;

const DIVISIONS = 3;
export const MAX_LEVEL = RANK_TIERS.length * DIVISIONS;
export const ROMAN = ["I", "II", "III"] as const;

/** n-darajaga kerakli XP: 50·n·(n−1). */
export const xpForLevel = (level: number) => 50 * level * (level - 1);

export interface Rank {
  level: number;
  tier: RankTier;
  division: RankDivision;
}

export function rankAt(level: number): Rank {
  const index = level - 1;
  return {
    level,
    tier: RANK_TIERS[Math.floor(index / DIVISIONS)],
    division: ((index % DIVISIONS) + 1) as RankDivision,
  };
}

export interface RankProgress extends Rank {
  /** Keyingi daraja uchun kerakli jami XP; eng yuqori darajada `null`. */
  nextXp: number | null;
  /** Joriy daraja ichidagi ulush, 0–100. */
  percent: number;
}

export function rankOf(xp: number): RankProgress {
  let level = 1;
  while (level < MAX_LEVEL && xp >= xpForLevel(level + 1)) level += 1;
  if (level === MAX_LEVEL) return { ...rankAt(level), nextXp: null, percent: 100 };
  const floor = xpForLevel(level);
  const nextXp = xpForLevel(level + 1);
  const percent = Math.floor((Math.max(0, xp - floor) / (nextXp - floor)) * 100);
  return { ...rankAt(level), nextXp, percent };
}

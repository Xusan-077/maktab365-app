import type { TeamResult } from "./scoring";

/**
 * Sirli quti maxsus qutilari (savolsiz): ochilganda bonus yoki jarima kartasi chiqadi. Karta
 * oldindan emas, ochilgan paytda tanlanadi: yetakchi jamoaga ko'proq jarima, orqada qolganga
 * ko'proq bonus tushadi — o'yin oxirigacha qiziq bo'lib qoladi.
 */

export const GOOD_POWERS = ["treasure", "gift", "rocket", "storm", "magnet"] as const;
export const BAD_POWERS = ["bomb", "banana", "swap", "heart", "empty"] as const;
export const POWER_IDS = [...GOOD_POWERS, ...BAD_POWERS] as const;
export type PowerId = (typeof POWER_IDS)[number];

/** Jamoa va ball tanlanadigan kartalar (magnit — olish, yurak — berish) uchun ball qadamlari. */
export const POWER_AMOUNTS = [5, 10, 15, 20, 25] as const;

export const TREASURE_POINTS = 50;
export const GIFT_POINTS = 15;
export const STORM_POINTS = 15;
export const BOMB_POINTS = 10;

/** Har ~shuncha qutidan bittasi maxsus (8 → 1, 12 → 2, 16 → 3). */
const BOXES_PER_POWER = 6;
/** Bonus/jarima qutilari ko'pi bilan shuncha: katta o'yinda ham savollar ko'pchilikni tashkil qiladi. */
export const MAX_POWER_TILES = 3;
/** Maxsus qutilar faqat shuncha qutidan boshlab qo'shiladi. */
const MIN_BOXES_FOR_POWERS = 5;

/**
 * Jami `boxCount` qutidan nechtasi maxsus (bonus/jarima). Tanlangan son — qutilarning **jami**
 * (savolli + maxsus): 24 tanlansa 24 ta quti, shundan 3 tasi maxsus va 21 tasi savolli.
 */
export const powerTileCount = (boxCount: number) =>
  boxCount >= MIN_BOXES_FOR_POWERS
    ? Math.min(MAX_POWER_TILES, Math.round(boxCount / BOXES_PER_POWER))
    : 0;

export const isPowerId = (value: unknown): value is PowerId =>
  typeof value === "string" && (POWER_IDS as readonly string[]).includes(value);

export const isGoodPower = (power: PowerId) => (GOOD_POWERS as readonly string[]).includes(power);

/** Karta jamoa tanlashni so'raydimi (boshqa jamoa bitta bo'lsa — o'zi tanlanadi). */
export const powerNeedsTarget = (power: PowerId) =>
  power === "magnet" || power === "swap" || power === "heart";

/** Karta ball miqdorini so'raydimi. */
export const powerNeedsAmount = (power: PowerId) => power === "magnet" || power === "heart";

/** Kartani tanlash mumkin bo'lgan nishon jamoalar (o'zidan boshqa, ma'noli bo'lganlari). */
export function powerTargets(scores: TeamResult[], team: number, power: PowerId): number[] {
  const own = scores[team]?.score ?? 0;
  return scores
    .map((item, index) => ({ index, score: item.score }))
    .filter(({ index, score }) => {
      if (index === team) return false;
      if (power === "magnet") return score > 0;
      if (power === "swap") return score !== own;
      return true;
    })
    .map(({ index }) => index);
}

/** Karta shu holatda biror narsani o'zgartiradimi (befoyda kartalar tushmaydi). */
export function isPowerUseful(scores: TeamResult[], team: number, power: PowerId): boolean {
  const own = scores[team]?.score ?? 0;
  const others = scores.filter((_, index) => index !== team).map((item) => item.score);
  switch (power) {
    case "treasure":
    case "gift":
    case "empty":
      return true;
    case "bomb":
    case "heart":
      return own > 0 && (power === "bomb" || others.length > 0);
    case "rocket":
      return others.some((score) => score > own);
    case "banana":
      return others.some((score) => score < own);
    case "storm":
      return others.some((score) => score > 0);
    case "magnet":
    case "swap":
      return powerTargets(scores, team, power).length > 0;
  }
}

/**
 * Ochilgan maxsus qutiga karta tanlaydi. Yetakchi (boshqalardan ko'p) — 75% jarima, oxirgi
 * (boshqalardan kam) — 75% bonus, qolgan holatda 50/50. Tanlangan guruhda foydali karta bo'lmasa —
 * ikkinchi guruhdan.
 */
export function pickPower(
  scores: TeamResult[],
  team: number,
  random: () => number = Math.random,
): PowerId {
  const own = scores[team]?.score ?? 0;
  const others = scores.filter((_, index) => index !== team).map((item) => item.score);
  const leading = others.length > 0 && others.every((score) => own > score);
  const trailing = others.length > 0 && others.every((score) => own < score);
  const badChance = leading ? 0.75 : trailing ? 0.25 : 0.5;
  const bad = random() < badChance;
  const useful = (pool: readonly PowerId[]) =>
    pool.filter((power) => isPowerUseful(scores, team, power));
  const first = useful(bad ? BAD_POWERS : GOOD_POWERS);
  const pool = first.length > 0 ? first : useful(bad ? GOOD_POWERS : BAD_POWERS);
  return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))] ?? "gift";
}

export interface PowerChoice {
  /** Nishon jamoa (`powerNeedsTarget`). */
  target?: number;
  /** Ball miqdori (`powerNeedsAmount`). */
  amount?: number;
}

const withScore = (team: TeamResult, score: number): TeamResult => ({
  ...team,
  score: Math.max(0, score),
});

/**
 * Karta ta'sirini qo'llaydi (o'zgarmas: yangi massiv). Ball 0 dan pastga tushmaydi; olish/berish
 * mavjud balldan oshmaydi. Jamoaning to'g'ri javoblar va savollar soni o'zgarmaydi.
 */
export function applyPower(
  scores: TeamResult[],
  team: number,
  power: PowerId,
  choice: PowerChoice = {},
): TeamResult[] {
  const own = scores[team];
  if (!own) return scores;
  const set = (index: number, score: number) =>
    (next = next.map((item, i) => (i === index ? withScore(item, score) : item)));
  let next = scores;

  switch (power) {
    case "treasure":
      set(team, own.score + TREASURE_POINTS);
      break;
    case "gift":
      set(team, own.score + GIFT_POINTS);
      break;
    case "bomb":
      set(team, own.score - BOMB_POINTS);
      break;
    case "empty":
      break;
    case "storm":
      next = scores.map((item, index) =>
        index === team ? item : withScore(item, item.score - STORM_POINTS),
      );
      break;
    case "rocket":
    case "banana": {
      // Eng yuqori (raketa) / eng past (banan) balli jamoa bilan o'rin almashish.
      const others = scores.map((item, index) => ({ index, score: item.score }));
      const pick = others
        .filter(({ index }) => index !== team)
        .sort((a, b) => (power === "rocket" ? b.score - a.score : a.score - b.score))[0];
      if (!pick) break;
      if (power === "rocket" ? pick.score <= own.score : pick.score >= own.score) break;
      set(team, pick.score);
      set(pick.index, own.score);
      break;
    }
    case "swap": {
      const target = choice.target;
      if (target === undefined || target === team || !scores[target]) break;
      set(team, scores[target].score);
      set(target, own.score);
      break;
    }
    case "magnet":
    case "heart": {
      const target = choice.target;
      if (target === undefined || target === team || !scores[target]) break;
      const from = power === "magnet" ? target : team;
      const to = power === "magnet" ? team : target;
      const amount = Math.min(Math.max(0, choice.amount ?? 0), scores[from].score);
      set(from, scores[from].score - amount);
      set(to, scores[to].score + amount);
      break;
    }
  }
  return next;
}

/** Ball o'zgarishlari (`next - prev`) — banner animatsiyasi uchun; o'zgarmaganlar tushiriladi. */
export const scoreDiffs = (prev: TeamResult[], next: TeamResult[]) =>
  next
    .map((item, team) => ({ team, points: item.score - (prev[team]?.score ?? 0) }))
    .filter(({ points }) => points !== 0);

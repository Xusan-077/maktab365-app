/** Sahna o'lchami va masshtab (fon shablonlari — `bg-effects.ts`, chizilishi — `components/presentation-demo/backgrounds`). */

/** Sahna o'lchami (px). Ichki o'lchamlar shu sahnada beriladi. */
export const STAGE_WIDTH = 1920;
export const STAGE_HEIGHT = 1080;

/**
 * Konteynerga sig'adigan masshtab (letterbox): `min((w − 2·margin) / 1920, (h − 2·margin) / 1080)`.
 * Joy yetmasa — 0 (sahna ko'rsatilmaydi).
 */
export function fitScale(width: number, height: number, margin = 0): number {
  const w = width - 2 * margin;
  const h = height - 2 * margin;
  if (w <= 0 || h <= 0) return 0;
  return Math.min(w / STAGE_WIDTH, h / STAGE_HEIGHT);
}

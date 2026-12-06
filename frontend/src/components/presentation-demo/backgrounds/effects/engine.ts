/**
 * Fan fon shablonlari uchun umumiy shartnoma. Har shablon — sof TS «dvigatel» (React'siz):
 * `frame()` har kadrda butun sahnani (1920×1080) chizadi, `burst()` — bosilgan nuqtada portlash,
 * `pulse()` — slayd almashganda butun fonga turtki. Ranglar temadan (`var(--pd-*)`) o'qiladi.
 */

import { STAGE_HEIGHT, STAGE_WIDTH } from "@/lib/presentation-demo/background";

export const W = STAGE_WIDTH;
export const H = STAGE_HEIGHT;

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Effekt ranglari: `bg-2` (to'q ton), `bg-3` (och ton), `pop` (urg'u) va `light` (fondagi oq). */
export interface EffectPalette {
  bg2: Rgb;
  bg3: Rgb;
  pop: Rgb;
  light: Rgb;
}

/** Sichqoncha/barmoq sahna pikselida; `active` — sahna ustida. */
export interface Pointer {
  x: number;
  y: number;
  active: boolean;
}

export interface FrameInput {
  ctx: CanvasRenderingContext2D;
  /** Boshlanishdan beri soniya. */
  t: number;
  /** Oldingi kadrdan beri soniya (≤ 0.05). */
  dt: number;
  pointer: Pointer;
  palette: EffectPalette;
  /** 0…1: title/end — 1, kontent slaydlari — sokinroq. */
  intensity: number;
}

export interface BgEngine {
  frame(input: FrameInput): void;
  burst(x: number, y: number, t: number): void;
  pulse(t: number): void;
}

export type EngineFactory = (random: () => number) => BgEngine;

export function rgba(color: Rgb, alpha: number): string {
  return `rgba(${color.r},${color.g},${color.b},${Math.max(0, Math.min(1, alpha))})`;
}

/** Qat'iy (seed'li) tasodif: still rejimda har safar bir xil rasm. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bosilgan nuqtadan tarqaluvchi to'lqin (bir nechta effektda umumiy). */
export interface Ripple {
  x: number;
  y: number;
  t0: number;
}

/** To'lqin halqasini chizish: radius vaqt bilan o'sadi, xiralashib yo'qoladi. */
export function drawRipples(
  ctx: CanvasRenderingContext2D,
  ripples: Ripple[],
  t: number,
  color: Rgb,
  speed = 620,
  life = 1.6,
) {
  for (const ripple of ripples) {
    const age = t - ripple.t0;
    if (age < 0 || age > life) continue;
    const fade = 1 - age / life;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, age * speed, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(color, 0.55 * fade);
    ctx.lineWidth = 2 + 10 * fade;
    ctx.stroke();
  }
}

export function dropOld(ripples: Ripple[], t: number, life: number): Ripple[] {
  return ripples.filter((ripple) => t - ripple.t0 < life);
}

/** a → b, k = 0…1. */
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Sakkiz qirrali yulduz (ikki kesishgan kvadrat) — girih va kompas uchun. */
export function star8Path(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  turn: number,
) {
  ctx.beginPath();
  for (let corner = 0; corner < 16; corner += 1) {
    const angle = turn + (corner * Math.PI) / 8;
    const radius = corner % 2 === 0 ? r : r * 0.62;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    if (corner === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

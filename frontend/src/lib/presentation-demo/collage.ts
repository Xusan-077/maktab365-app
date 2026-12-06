/**
 * Tarix (history) temasining kollaj foni — sof geometriya (`components/presentation-demo/backgrounds/CollageBg`
 * chizadi; namuna — `docs/reference/Tarix_kollaj_shablon.html`). Hammasi deterministik: urug' (seed) doimiy,
 * `Math.random` yo'q — server va klient bir xil chizadi (hydration xatosi bo'lmaydi).
 *
 * Har slayd turida bir xil bo'laklar to'plami (qora qog'oz, kraft, gazeta, oq varaq, polaroid, ikki skotch)
 * boshqa joyda turadi; slayd almashganda bo'laklar yangi joyga silliq ko'chadi. Joylashuvlar 1920×1080 sahna
 * pikselida, qo'lda belgilangan. Qoida: matn hech qachon rangli qog'oz ustida emas — kontent slaydlarida
 * matn oq varaq ustida (varaq sahna ichki maydonidan kattaroq), title/end'da rangli bo'laklar matn
 * ustunidan (x ≤ 1300) va matn blokidan tashqarida.
 */

import type { Deck } from "./types";

export const COLLAGE_KINDS = ["title", "end", "content"] as const;
export type CollageKind = (typeof COLLAGE_KINDS)[number];

export const PIECE_IDS = ["black", "kraft", "news", "sheet", "polaroid", "tapeA", "tapeB"] as const;
export type PieceId = (typeof PIECE_IDS)[number];

/** Qog'oz bo'laklari (yirtilgan chekkali) — qolganlari polaroid va skotch. */
export const PAPER_IDS = ["black", "kraft", "news", "sheet"] as const satisfies readonly PieceId[];
export type PaperId = (typeof PAPER_IDS)[number];

export interface PieceBox {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Gradus. */
  rotate: number;
}

/** Parallaks chuqurligi (px, sichqoncha chetda bo'lganda siljish): orqadagi bo'lak kam, oldingisi ko'p. */
export const PIECE_DEPTH: Record<PieceId, number> = {
  black: 6,
  kraft: 8,
  sheet: 10,
  news: 12,
  polaroid: 20,
  tapeA: 28,
  tapeB: 28,
};

/** Yirtilgan chekka urug'lari — har bo'lakning shakli doim bir xil. */
export const PAPER_SEED: Record<PaperId, number> = { black: 1, kraft: 2, news: 3, sheet: 9 };

/**
 * Joylashuvlar. Kontent slaydlarida `SlideFrame` maydoni 120…1800 × 96…992; oq varaq uni har tomondan
 * ≥ 40 px bilan qoplaydi (yirtiq chekka 14 px + parallaks 10 px dan ko'p). Title/end'da matn chap
 * ustunda (120…1300), shuning uchun bo'laklar o'ngda, tepada (y < 260) va pastda (y > 820).
 */
export const COLLAGES: Record<CollageKind, Record<PieceId, PieceBox>> = {
  title: {
    black: { left: 1330, top: -70, width: 690, height: 600, rotate: 0 },
    kraft: { left: -90, top: 860, width: 1300, height: 320, rotate: -1 },
    news: { left: -50, top: -60, width: 580, height: 290, rotate: -2 },
    sheet: { left: 1270, top: 600, width: 700, height: 560, rotate: 3 },
    polaroid: { left: 1390, top: 170, width: 440, height: 580, rotate: 4 },
    tapeA: { left: 1500, top: 140, width: 220, height: 64, rotate: -6 },
    tapeB: { left: 1060, top: 836, width: 220, height: 64, rotate: 10 },
  },
  end: {
    black: { left: 1380, top: 560, width: 640, height: 600, rotate: 0 },
    kraft: { left: 1340, top: -90, width: 700, height: 380, rotate: 2 },
    news: { left: -60, top: 970, width: 820, height: 200, rotate: 1 },
    sheet: { left: 1340, top: 230, width: 560, height: 560, rotate: -3 },
    polaroid: { left: 1430, top: 290, width: 400, height: 520, rotate: -5 },
    tapeA: { left: 1530, top: 262, width: 200, height: 64, rotate: 5 },
    tapeB: { left: 1340, top: 1000, width: 240, height: 64, rotate: -8 },
  },
  content: {
    black: { left: 1560, top: 790, width: 520, height: 400, rotate: 2 },
    kraft: { left: -110, top: -90, width: 640, height: 300, rotate: -3 },
    news: { left: 1380, top: -70, width: 600, height: 230, rotate: 2 },
    sheet: { left: 76, top: 48, width: 1768, height: 990, rotate: -0.3 },
    polaroid: { left: 1836, top: 560, width: 260, height: 330, rotate: -8 },
    tapeA: { left: 1790, top: 690, width: 150, height: 56, rotate: 84 },
    tapeB: { left: -30, top: 1010, width: 230, height: 60, rotate: -28 },
  },
};

export function collageKind(layout: string): CollageKind {
  return layout === "title" || layout === "end" ? layout : "content";
}

/** Deterministik psevdo-tasodifiy sonlar [0, 1) (namunadagi LCG). */
export function rng(seed: number): () => number {
  let state = (seed * 9301 + 49297) % 233280;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

/** Har tomondagi nuqtalar soni doimiy: o'lcham o'zgarganda `clip-path` silliq animatsiya bo'ladi. */
const POINTS_X = 64;
const POINTS_Y = 36;
const TEAR_AMPLITUDE = 14;

/**
 * Yirtilgan chekka: to'rtburchak perimetri bo'ylab normal yo'nalishda ±14 px siljigan nuqtalar.
 * Natija — foizdagi `polygon(...)` (bo'lak o'lchami o'zgarsa ham shakli saqlanadi).
 */
export function tornPolygon(width: number, height: number, seed: number): string {
  const random = rng(seed);
  const points: string[] = [];
  const pct = (value: number, size: number) => ((value / size) * 100).toFixed(2);
  const edge = (x0: number, y0: number, x1: number, y1: number, count: number) => {
    const length = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = -(y1 - y0) / length;
    const ny = (x1 - x0) / length;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const offset = (random() - 0.5) * 2 * TEAR_AMPLITUDE;
      const x = x0 + (x1 - x0) * t + nx * offset;
      const y = y0 + (y1 - y0) * t + ny * offset;
      points.push(`${pct(x, width)}% ${pct(y, height)}%`);
    }
  };
  edge(0, 0, width, 0, POINTS_X);
  edge(width, 0, width, height, POINTS_Y);
  edge(width, height, 0, height, POINTS_X);
  edge(0, height, 0, 0, POINTS_Y);
  return `polygon(${points.join(",")})`;
}

/** Gazeta bo'lagidagi «matn» qatorlari: yuqoridan px va eni (bo'lak enidan %). Bo'lakdan tashqarisi kesiladi. */
export function newsLines(seed: number, maxHeight = 800): { top: number; width: number }[] {
  const random = rng(seed);
  const lines: { top: number; width: number }[] = [];
  let y = 110;
  while (y < maxHeight) {
    lines.push({ top: y, width: 50 + random() * 45 });
    y += 16;
    if (random() < 0.12) y += 14;
  }
  return lines;
}

/** Polaroid surati: taqdimotdagi birinchi darslik rasmi; imzo — `alt` dagi «…» qismi. */
export function deckPhoto(deck: Deck): { src: string; caption?: string } | undefined {
  for (const entry of deck.slides) {
    if (entry.status !== "ok" || entry.slide.layout !== "image-text") continue;
    const { src, alt } = entry.slide.image;
    if (!src) continue;
    const quoted = /«([^»]+)»/.exec(alt)?.[1];
    return { src, caption: quoted };
  }
  return undefined;
}

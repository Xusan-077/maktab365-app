/** `graph` slaydi: egri chiziqni namunalash, ildizlar, cho'qqi (ekstremum) va o'q bo'linmalari. */

export type Fn = (x: number) => number;

export interface Point {
  x: number;
  y: number;
}

export const GRAPH_SAMPLES = 360;

/** Egri chiziq bo'laklari: aniqlanmagan yoki ko'rinish oynasidan juda uzoq nuqtada uziladi. */
export function sampleCurve(
  fn: Fn,
  [x0, x1]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  samples = GRAPH_SAMPLES,
): Point[][] {
  const span = y1 - y0;
  const lo = y0 - span * 4;
  const hi = y1 + span * 4;
  const segments: Point[][] = [];
  let current: Point[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const x = x0 + ((x1 - x0) * i) / samples;
    const y = fn(x);
    if (!Number.isFinite(y) || y < lo || y > hi) {
      if (current.length > 1) segments.push(current);
      current = [];
      continue;
    }
    current.push({ x, y });
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

const close = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

function bisect(fn: Fn, a: number, b: number, fa: number): number {
  let left = a;
  let right = b;
  let fl = fa;
  for (let i = 0; i < 60; i += 1) {
    const mid = (left + right) / 2;
    const fm = fn(mid);
    if (!Number.isFinite(fm)) return mid;
    if (fm === 0) return mid;
    if (Math.sign(fm) === Math.sign(fl)) {
      left = mid;
      fl = fm;
    } else {
      right = mid;
    }
  }
  return (left + right) / 2;
}

/** Ishora o'zgarishi bo'yicha ildizlar; urinma ildiz (D = 0) — kichik qiymatli lokal ekstremum. */
export function findRoots(
  fn: Fn,
  [x0, x1]: readonly [number, number],
  samples = GRAPH_SAMPLES * 2,
): number[] {
  const step = (x1 - x0) / samples;
  const eps = step / 2;
  const roots: number[] = [];
  const push = (x: number) => {
    const rounded = Math.abs(x) < 1e-9 ? 0 : x;
    if (!roots.some((root) => close(root, rounded, eps * 2))) roots.push(rounded);
  };
  let prevX = x0;
  let prevY = fn(x0);
  if (prevY === 0) push(x0);
  for (let i = 1; i <= samples; i += 1) {
    const x = x0 + step * i;
    const y = fn(x);
    if (Number.isFinite(y) && Number.isFinite(prevY)) {
      if (y === 0) push(x);
      else if (prevY !== 0 && Math.sign(y) !== Math.sign(prevY)) {
        // Uzilish (1/x) ildiz emas: ikkala tomonda ham qiymat kichik bo'lishi kerak.
        const root = bisect(fn, prevX, x, prevY);
        if (Math.abs(fn(root)) < 1e-6) push(root);
      }
    }
    prevX = x;
    prevY = y;
  }
  // Urinma ildiz: ishora o'zgarmaydi, lekin ekstremum qiymati ~0.
  for (const extremum of findExtrema(fn, [x0, x1], samples)) {
    if (Math.abs(extremum.y) < 1e-6) push(extremum.x);
  }
  return roots.sort((a, b) => a - b);
}

function goldenRefine(fn: Fn, a: number, b: number, max: boolean): number {
  const ratio = (Math.sqrt(5) - 1) / 2;
  const score = (x: number) => (max ? -fn(x) : fn(x));
  let left = a;
  let right = b;
  for (let i = 0; i < 80; i += 1) {
    const c = right - ratio * (right - left);
    const d = left + ratio * (right - left);
    if (score(c) < score(d)) right = d;
    else left = c;
  }
  return (left + right) / 2;
}

/** Ichki lokal minimum/maksimumlar (parabola cho'qqisi va h.k.). */
export function findExtrema(
  fn: Fn,
  [x0, x1]: readonly [number, number],
  samples = GRAPH_SAMPLES,
): Point[] {
  const step = (x1 - x0) / samples;
  const ys = Array.from({ length: samples + 1 }, (_, i) => fn(x0 + step * i));
  const out: Point[] = [];
  for (let i = 1; i < samples; i += 1) {
    const [a, b, c] = [ys[i - 1]!, ys[i]!, ys[i + 1]!];
    if (![a, b, c].every(Number.isFinite)) continue;
    const isMin = b <= a && b < c;
    const isMax = b >= a && b > c;
    if (!isMin && !isMax) continue;
    const x = goldenRefine(fn, x0 + step * (i - 1), x0 + step * (i + 1), isMax);
    const y = fn(x);
    if (Number.isFinite(y)) out.push({ x: Math.abs(x) < 1e-9 ? 0 : x, y });
  }
  return out;
}

/** O'q bo'linmalari: ~8 ta «chiroyli» qadam (1, 2, 5 × 10ⁿ). */
export function niceTicks([min, max]: readonly [number, number], target = 8): number[] {
  const raw = (max - min) / target;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * power).find((value) => value >= raw) ?? power * 10;
  const ticks: number[] = [];
  const last = Math.floor(max / step + 1e-9);
  for (let k = Math.ceil(min / step - 1e-9); k <= last; k += 1) {
    ticks.push(Number((k * step).toFixed(10)) || 0);
  }
  return ticks;
}

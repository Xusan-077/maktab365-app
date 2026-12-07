/** Admin bosh sahifasi diagrammalari uchun sof mantiq. */

export type OverviewSeries =
  "book_opens" | "deck_opens" | "game_sessions" | "downloads" | "signups";

/** Seriyalar va ularning ranglari — qat'iy tartibda (rang seriyaga bog'liq, o'rniga emas). */
export const OVERVIEW_SERIES: readonly { key: OverviewSeries; color: string }[] = [
  { key: "book_opens", color: "var(--chart-1)" },
  { key: "deck_opens", color: "var(--chart-2)" },
  { key: "game_sessions", color: "var(--chart-3)" },
  { key: "downloads", color: "var(--chart-4)" },
  { key: "signups", color: "var(--chart-5)" },
];

export const seriesColor = (key: OverviewSeries) =>
  OVERVIEW_SERIES.find((series) => series.key === key)!.color;

export type Trend = { kind: "flat" } | { kind: "new" } | { kind: "up" | "down"; percent: number };

/** Oldingi teng davrga nisbatan o'zgarish. */
export function trend(current: number, previous: number): Trend {
  if (current === previous) return { kind: "flat" };
  if (previous === 0) return { kind: "new" };
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  if (percent === 0) return { kind: "flat" };
  return { kind: current > previous ? "up" : "down", percent };
}

/** O'q uchun «chiroyli» yuqori chegara va 4 ta teng bo'linma (1, 2, 2.5, 5 × 10ⁿ). */
export function niceScale(max: number, steps = 4): { max: number; ticks: number[] } {
  if (max <= 0) return { max: steps, ticks: Array.from({ length: steps + 1 }, (_, i) => i) };
  const raw = max / steps;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10].map((m) => m * power).find((candidate) => candidate >= raw) ?? 10 * power;
  const nice = Math.max(1, step % 1 === 0 ? step : Math.ceil(step));
  return { max: nice * steps, ticks: Array.from({ length: steps + 1 }, (_, i) => i * nice) };
}

/** Ko'rsatkich nuqtasining x koordinatasi bo'yicha eng yaqin indeks. */
export function nearestIndex(x: number, width: number, count: number): number {
  if (count <= 1 || width <= 0) return 0;
  const index = Math.round((x / width) * (count - 1));
  return Math.min(count - 1, Math.max(0, index));
}

/** Halqa (donut) bo'laklari: boshlanish ulushi va ulush (0..1), bo'sh bo'laklar tashlanadi. */
export function donutSegments<T extends { value: number }>(
  items: readonly T[],
): (T & { start: number; share: number })[] {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total === 0) return [];
  let start = 0;
  return items
    .filter((item) => item.value > 0)
    .map((item) => {
      const share = item.value / total;
      const segment = { ...item, start, share };
      start += share;
      return segment;
    });
}

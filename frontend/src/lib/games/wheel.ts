/**
 * Omad charhi geometriyasi. Ko'rsatkich tepada (0°); 0-sektor tepadan soat yo'nalishi bo'yicha
 * `[0, 360/n)` oralig'ida. Charx soat yo'nalishida `rotation` gradusga burilganda ko'rsatkich
 * charxning `-rotation` burchagidagi sektorga tushadi.
 */

const normalize = (deg: number) => ((deg % 360) + 360) % 360;

export const sectorAngle = (sectorCount: number) => 360 / sectorCount;

/** Burilish burchagi bo'yicha ko'rsatkich ostidagi sektor indeksi. */
export function sectorAt(rotation: number, sectorCount: number): number {
  if (sectorCount < 1) throw new RangeError("sectorCount must be ≥ 1");
  const pointer = normalize(-rotation);
  return Math.min(Math.floor(pointer / sectorAngle(sectorCount)), sectorCount - 1);
}

/**
 * `target` sektor markazi ko'rsatkich ostida to'xtashi uchun yakuniy burchak: joriydan oldinga,
 * kamida `turns` to'liq aylanish. `jitter` (−0.5…0.5) — markazdan siljish (sektor ichida qoladi).
 */
export function spinRotation(
  current: number,
  target: number,
  sectorCount: number,
  turns = 5,
  jitter = 0,
): number {
  const size = sectorAngle(sectorCount);
  const offset = Math.max(-0.4, Math.min(0.4, jitter)) * size;
  // Charx shu burchakda bo'lsa target markazi tepada: rotation ≡ −(target + 0.5)·size.
  const goal = normalize(-(target + 0.5) * size - offset);
  const delta = normalize(goal - normalize(current));
  return current + turns * 360 + delta;
}

/*
 * Sektorlar = o'yin savollari: `i`-sektor (yozuvi `i + 1`) `i`-savol. Bonus/×2 sektorlari yo'q —
 * faqat savollar o'ynaladi; o'ynalgan sektor kulrang bo'ladi va qayta tushmaydi.
 */

export const WHEEL_SPIN_SECONDS = 4;
/** Aylanish egri chizig'i: tez boshlanib, sekin to'xtaydi. */
export const WHEEL_SPIN_EASE = [0.17, 0.67, 0.12, 1] as const;

/** Sektor ranglari palitrasi (`.game-wheel-disc` `--sector-1…4`). */
export const WHEEL_PALETTE_SIZE = 4;

/**
 * Har sektor rangi (1…4): qo'shni sektorlar — charx yopilgan joyda oxirgi va birinchi ham — bir
 * xil rangda bo'lmaydi.
 */
export function sectorColors(sectorCount: number): number[] {
  const colors = Array.from({ length: sectorCount }, (_, i) => (i % WHEEL_PALETTE_SIZE) + 1);
  if (sectorCount > 1 && colors[sectorCount - 1] === colors[0]) {
    const before = colors[sectorCount - 2];
    colors[sectorCount - 1] =
      [2, 3, 4].find((color) => color !== before && color !== colors[0]) ?? 2;
  }
  return colors;
}

/**
 * Zaxira ranglar (`globals.css` `--color-game-sector-*` bilan bir xil): stilda token bo'lmasa ham
 * charx rangli chiqadi (2026-12-02: Cloudflare build eski `globals.css` bilan chiqqan, sektorlar oq edi).
 */
const SECTOR_FALLBACK: Record<number, string> = {
  1: "#4f5be0",
  2: "#c026d3",
  3: "#047857",
  4: "#b45309",
};
const PLAYED_FALLBACK = "#cbd5e1";

/** Charx foni: o'ynalgan sektorlar kulrang; har biri `conic-gradient` (keskin chegaralar, o'tishsiz). */
export function wheelGradient(sectorCount: number, played: readonly number[] = []): string {
  const size = sectorAngle(sectorCount);
  const colors = sectorColors(sectorCount);
  const stops = colors.map((color, i) => {
    const fill = played.includes(i)
      ? `var(--sector-played, ${PLAYED_FALLBACK})`
      : `var(--sector-${color}, ${SECTOR_FALLBACK[color]})`;
    return `${fill} ${i * size}deg ${(i + 1) * size}deg`;
  });
  return `conic-gradient(${stops.join(", ")})`;
}

/** Hali o'ynalmagan sektorlardan tasodifiysi; hammasi o'ynalgan bo'lsa `null`. */
export function pickSector(
  sectorCount: number,
  played: readonly number[],
  random: () => number = Math.random,
): number | null {
  const left = Array.from({ length: sectorCount }, (_, i) => i).filter((i) => !played.includes(i));
  if (!left.length) return null;
  return left[Math.min(left.length - 1, Math.floor(random() * left.length))];
}

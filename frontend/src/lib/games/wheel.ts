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
  /** 1 — soat yo'nalishida, −1 — teskari (charx teskari turtilganda). */
  direction: 1 | -1 = 1,
): number {
  const size = sectorAngle(sectorCount);
  const offset = Math.max(-0.4, Math.min(0.4, jitter)) * size;
  // Charx shu burchakda bo'lsa target markazi tepada: rotation ≡ −(target + 0.5)·size.
  const goal = normalize(-(target + 0.5) * size - offset);
  if (direction === -1) return current - turns * 360 - normalize(normalize(current) - goal);
  const delta = normalize(goal - normalize(current));
  return current + turns * 360 + delta;
}

/*
 * Sektorlar = hali o'ynalmagan savollar (tartibda): o'ynalgan savol charxdan tushib ketadi, charx
 * qolganlarga qayta bo'linadi. Bonus/×2 sektorlari yo'q.
 */

/** Charxdagi savollar: o'ynalmaganlarining indekslari, tartibda. */
export const remainingQuestions = (total: number, played: readonly number[]) =>
  Array.from({ length: total }, (_, i) => i).filter((i) => !played.includes(i));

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

/** Sektor rangi (1…4) uchun CSS qiymati (`.game-wheel-disc` ichida token, aks holda zaxira). */
export const sectorFill = (color: number) =>
  `var(--sector-${color}, ${SECTOR_FALLBACK[color] ?? SECTOR_FALLBACK[1]})`;

/** Charx foni: o'ynalgan sektorlar kulrang; har biri `conic-gradient` (keskin chegaralar, o'tishsiz). */
export function wheelGradient(sectorCount: number, played: readonly number[] = []): string {
  const size = sectorAngle(sectorCount);
  const colors = sectorColors(sectorCount);
  const stops = colors.map((color, i) => {
    const fill = played.includes(i)
      ? `var(--sector-played, ${PLAYED_FALLBACK})`
      : sectorFill(color);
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

/** CSS `transform` matritsasidan burilish burchagi (gradus, 0…360) — animatsiya paytida o'qish uchun. */
export function rotationFromTransform(transform: string): number | null {
  const match = /^matrix\(([^)]+)\)$/.exec(transform.trim());
  if (!match) return null;
  const [a, b] = match[1].split(",").map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return normalize((Math.atan2(b, a) * 180) / Math.PI);
}

/** Markazga nisbatan nuqta burchagi (gradus, tepada 0°, soat yo'nalishida o'sadi). */
export const pointerAngle = (dx: number, dy: number) =>
  normalize((Math.atan2(dx, -dy) * 180) / Math.PI);

/** Ikki burchak orasidagi eng qisqa farq (−180…180). */
export const angleDelta = (from: number, to: number) => {
  const delta = normalize(to - from);
  return delta > 180 ? delta - 360 : delta;
};

/** Sudrab qo'yib yuborilganda: shu tezlikdan (°/ms) kamida — charx aylanadi. */
export const FLICK_MIN_SPEED = 0.25;

/** Qo'yib yuborish tezligi (°/ms) → aylanishlar soni: sekin turtki 3, kuchli 8. */
export const flickTurns = (speed: number) =>
  Math.round(Math.min(8, Math.max(3, 3 + (Math.abs(speed) - FLICK_MIN_SPEED) * 4)));

/*
 * Charx strelkasi fizikasi. Pinlar sektor chegaralarida (`k · 360/n`). Charx soat yo'nalishida
 * aylanganda tepadagi pinlar chapdan o'ngga o'tadi: strelka uchiga `POINTER_CONTACT_DEG` oraliqda
 * tegib, uni o'ngga (manfiy burchak) itaradi; pin o'tib ketgach strelka prujina kabi so'nib
 * tebranib qaytadi. CSS animatsiyasi har pinda qayta boshlanmaydi — titrash yo'q.
 */

/** Strelkaning eng katta og'ishi (gradus). */
export const POINTER_MAX_DEG = 28;
/** Pin strelkaga shuncha gradus oldin tegadi (sektor yarmidan oshmaydi). */
export const pointerContact = (sectorCount: number) =>
  Math.min(12, sectorAngle(sectorCount) * 0.45);

/**
 * Pin itarayotgan og'ish (gradus; `null` — tegmayapti). `wheel` — charx burchagi, `direction` —
 * aylanish yo'nalishi (1 soat yo'nalishida, −1 teskari).
 */
export function pinPush(wheel: number, sectorCount: number, direction: 1 | -1): number | null {
  if (sectorCount < 2) return null;
  const size = sectorAngle(sectorCount);
  const contact = pointerContact(sectorCount);
  // Eng yaqin pinning strelkaga nisbatan burchagi (−size/2 … size/2).
  const phase = normalize(wheel) % size;
  const relative = phase > size / 2 ? phase - size : phase;
  if (direction === 1 && relative >= -contact && relative <= 0) {
    return -POINTER_MAX_DEG * (1 + relative / contact);
  }
  if (direction === -1 && relative >= 0 && relative <= contact) {
    return POINTER_MAX_DEG * (1 - relative / contact);
  }
  return null;
}

export interface PointerState {
  angle: number;
  velocity: number;
}

const POINTER_STIFFNESS = 900;
const POINTER_DAMPING = 16;

/**
 * Strelkaning bir qadami (`dt` soniyada): pin itarayotgan bo'lsa strelka pin bilan birga
 * (orqasidan o'tib ketolmaydi), aks holda so'nuvchi prujina bilan 0 ga qaytadi. `crossed` — shu
 * qadamda pin strelka ostidan o'tdi (juda tez aylanishda tegish oralig'i kadrlar orasida qolib
 * ketadi — baribir itarilgan deb hisoblanadi).
 */
export function stepPointer(
  state: PointerState,
  push: number | null,
  dt: number,
  crossed: 0 | 1 | -1 = 0,
): PointerState {
  const step = Math.min(Math.max(dt, 0), 0.05);
  const target = crossed !== 0 ? -crossed * POINTER_MAX_DEG : push;
  if (target !== null && (target < 0 ? target < state.angle : target > state.angle)) {
    return { angle: target, velocity: step > 0 ? (target - state.angle) / step : 0 };
  }
  const velocity =
    state.velocity + (-POINTER_STIFFNESS * state.angle - POINTER_DAMPING * state.velocity) * step;
  // Tez aylanishda prujina zarbi strelkani haddan tashqari og'dirmasin.
  const limit = POINTER_MAX_DEG + 6;
  const angle = Math.max(-limit, Math.min(limit, state.angle + velocity * step));
  if (Math.abs(angle) < 0.02 && Math.abs(velocity) < 0.05) return { angle: 0, velocity: 0 };
  return { angle, velocity };
}

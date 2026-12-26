import { RADIUS, STEP, type CardStyle } from "./wall";

/** Birinchi va oxirgi kitob kirib keladigan payt (kirish davomiyligi ulushida). */
const ENTER = [0.01, 0.37] as const;
/** Bitta kitobning paydo bo'lishi. */
const POP = 0.05;
/**
 * Lenta yo'li — burchak bo'yicha (gradus, kamayib boradi): `START` da kiradi, bir aylana halqa,
 * `LEAVE` dan boshlab halqadan chiqib, `ARRIVE` da karusel devoriga ulanadi (0 — devor markazi).
 */
const START = 504;
const LEAVE = 165;
const ARRIVE = 80;
/** Burilishda lenta avval ekrandan o'ngga chiqadi, karusel balandligiga shu burchakdan keyin tushadi. */
const DESCEND = 115;
/** Shu burchakdan narida (chapda) karta ekrandan chiqib ketgan. */
const GONE = -80;
/** Karusel devorining `ARRIVE` gacha bo'lgan qismi (kartalarda). */
const WALL = ARRIVE / STEP;
/** Tashqaridan qarash burchaklari (gradus). */
const PITCH = -36;
const ROLL = 7;
/** Kursor halqani shuncha og'diradi (gradus). */
const LEAN = 10;
/** `CurvedWall` dagi `perspective` (karta eni birligida). */
const EYE = 5.5;
/** Kameraga shundan yaqin kelgan karta so'nib yo'qoladi. */
const NEAR = 3.8;
const NEAR_FADE = 0.9;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const smooth = (x: number) => x * x * (3 - 2 * x);
const easeOutBack = (x: number) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

/** Yuklanish foizi: halqaga terilgan kitoblar ulushi. */
export function ringPercent(progress: number): number {
  return Math.round(clamp01((progress - ENTER[0]) / (ENTER[1] + POP - ENTER[0])) * 100);
}

/** Kartaning lentadagi navbati: lenta oxiri karusel devorining o'ng chetida to'xtaydi. */
export function ringOrder(index: number, count: number): number {
  return (index + count - 1 - WALL) % count;
}

/**
 * Lenta boshidagi karta karusel markazidan qancha uzoqda (kartalarda). Kitoblar terilayotganda ham,
 * karuselga oqib kirayotganda ham tezlik bir xil, oxirida ravon karuselning o'z tezligiga tushadi.
 */
export function ringShift(progress: number, count: number): number {
  const speed = (count - 1) / (ENTER[1] - ENTER[0]);
  const travel = ((START - ARRIVE) * count) / 360 / speed;
  const rest = 1 - ENTER[1];
  const braking = 1.5 * (rest - travel);
  const left = 1 - clamp01(progress);
  const eased = (Math.min(left, braking) / braking) ** 3 * (braking / 3);
  return WALL - (count - 1) + speed * (eased + Math.max(0, left - braking));
}

/**
 * Halqaning kameradan masofasi va balandligi: karusel ustidagi bo'sh joyga sig'adi, unga tegmaydi.
 * Hammasi kartalarda: `width`, `height` — ekran, `wall` — karusel markazi ekran tepasidan.
 */
export function ringFrame(width: number, height: number, wall: number) {
  const free = wall - 0.8;
  const size = Math.min(width * 0.8, free * 1.2);
  const centre = Math.min(height / 2, free - size * 0.4);
  return { distance: Math.max(0, EYE * ((2 * RADIUS + 1) / size - 1)), rise: centre - wall };
}

export interface RingView {
  progress: number;
  distance: number;
  /** Halqa markazi karuseldan shuncha balandda (kartalarda, manfiy — tepada). */
  rise: number;
  /** Kursor o'rni ekran markazidan: -0.5…0.5. */
  lean: { x: number; y: number };
}

/**
 * Kartaning lentadagi o'rni. Halqa tashqaridan va tepadan ko'rinadi; `ARRIVE` dan keyin bu aynan
 * `wallStyle` dagi devor. `offset` — karusel markazidan uzoqlik (kartalarda), `order` — navbat.
 */
export function ringStyle(
  offset: number,
  order: number,
  count: number,
  { progress, distance, rise, lean }: RingView,
): CardStyle {
  const shown = clamp01((progress - mix(ENTER[0], ENTER[1], order / Math.max(1, count - 1))) / POP);
  const angle = Math.min(offset, WALL) * STEP + (Math.max(0, offset - WALL) * 360) / count;
  const ring = smooth(clamp01((angle - ARRIVE) / (LEAVE - ARRIVE)));

  const centreZ = mix(RADIUS, -distance, ring);
  const height = smooth(clamp01((angle - ARRIVE) / (DESCEND - ARRIVE)));
  const centreY = (height * rise * (EYE - centreZ)) / EYE;
  // Halqa ko'z sathidan tepada: shuncha ko'proq egilsa, baribir tepadan ko'rinadi.
  const above = (Math.atan(rise / EYE) * 180) / Math.PI;
  const pitch = (PITCH + above - lean.y * LEAN) * ring;
  const roll = (ROLL + lean.x * LEAN) * ring;
  const x = RADIUS * Math.sin(toRadians(angle));
  const z = -RADIUS * Math.cos(toRadians(angle));

  // Kartaning markazga nisbatan o'rni: orqasi ko'rinsa ag'dariladi (muqova teskari o'qilmasin).
  const [a, b] = [toRadians(pitch), toRadians(roll)];
  const vx = x * Math.cos(b);
  const vy = x * Math.sin(b) * Math.cos(a) - z * Math.sin(a);
  const vz = x * Math.sin(b) * Math.sin(a) + z * Math.cos(a);
  const flipped = vx * vx + vy * (vy + centreY) - vz * (EYE - centreZ - vz) < 0;
  const near = clamp01((NEAR - centreZ - vz) / NEAR_FADE);
  const opacity = angle < GONE ? 0 : Math.min(1, shown * 3) * near;

  const card = (value: number) => `calc(var(--card) * ${value.toFixed(3)})`;
  return {
    transform:
      `translate3d(0, ${card(centreY)}, ${card(centreZ)}) ` +
      `rotateX(${pitch.toFixed(2)}deg) rotateZ(${roll.toFixed(2)}deg) ` +
      `translate3d(${card(x)}, 0, ${card(z)}) rotateY(${(flipped ? 180 - angle : -angle).toFixed(2)}deg) ` +
      `scale(${mix(0.5, 1, easeOutBack(shown)).toFixed(3)})`,
    visibility: opacity === 0 ? "hidden" : "visible",
    opacity: opacity.toFixed(3),
  };
}

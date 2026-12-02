import { isPowerId, powerTileCount, type PowerId } from "./power-ups";

/**
 * Sirli quti: savolli qutilar + savolsiz maxsus (bonus/jarima) qutilar. Savolli qutilar soni
 * o'yinga kelgan savollar soniga teng — tanlangan savollarning hammasi o'ynaladi; maxsus qutilar
 * (~har 3 savolga bittasi) to'rga tasodifiy joylarga qo'shiladi.
 */

export type BoxResult = "correct" | "wrong" | "power";

export interface BoxCell {
  /** `questions` dagi indeks; maxsus quti — `null`. */
  question: number | null;
  /** Ochilgan qutining natijasi; yopiq — `null`. */
  result: BoxResult | null;
  /** Maxsus quti kartasi — ochilganda tanlanadi (sahifa yangilansa o'zgarmasin). */
  power?: PowerId;
}

/** Fisher–Yates. */
function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/** Qutilar to'ri: savollar tartibda, maxsus qutilar tasodifiy joylarda. */
export function makeBoxes(questionCount: number, random: () => number = Math.random): BoxCell[] {
  const count = Math.max(0, questionCount);
  const powers = powerTileCount(count);
  const slots = shuffle(
    Array.from({ length: count + powers }, (_, index) => index),
    random,
  ).slice(0, powers);
  const special = new Set(slots);
  let question = 0;
  return Array.from({ length: count + powers }, (_, index) =>
    special.has(index) ? { question: null, result: null } : { question: question++, result: null },
  );
}

export const isPowerBox = (box: BoxCell) => box.question === null;

export const allOpened = (boxes: BoxCell[]) =>
  boxes.length > 0 && boxes.every((box) => box.result !== null);

export const openedCount = (boxes: BoxCell[]) => boxes.filter((box) => box.result !== null).length;

/** Qutini ochish (o'zgarmas). Allaqachon ochilgan quti o'zgarmaydi. */
export function openBox(boxes: BoxCell[], cell: number, result: BoxResult): BoxCell[] {
  return boxes.map((box, index) =>
    index === cell && box.result === null ? { ...box, result } : box,
  );
}

/** Maxsus qutiga karta biriktiradi (faqat yopiq va hali kartasiz qutiga). */
export function setBoxPower(boxes: BoxCell[], cell: number, power: PowerId): BoxCell[] {
  return boxes.map((box, index) =>
    index === cell && isPowerBox(box) && box.result === null && !box.power
      ? { ...box, power }
      : box,
  );
}

/** Saqlangan holat to'g'ri shakldami (eski versiya holati tiklanmaydi). */
export const isBoxBoard = (value: unknown): value is BoxCell[] =>
  Array.isArray(value) &&
  value.every((box) => {
    if (typeof box !== "object" || box === null) return false;
    const cell = box as Record<string, unknown>;
    if ("kind" in cell && cell.kind !== "question") return false;
    if (cell.question !== null && typeof cell.question !== "number") return false;
    return cell.power === undefined || isPowerId(cell.power);
  });

import { isPowerId, powerTileCount, type PowerId } from "./power-ups";

/**
 * Sirli quti: savolli qutilar + savolsiz maxsus (bonus/jarima) qutilar. Tanlangan son — qutilarning
 * jami: maxsus qutilar (~har 4 qutidan bittasi) shu songa kiradi, qolganlari savolli
 * (`boxQuestionCount`). Maxsus qutilar to'rda tasodifiy joylarda.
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

/** `boxCount` ta qutidan nechtasi savolli (qolgani — maxsus). */
export const boxQuestionCount = (boxCount: number) =>
  Math.max(0, boxCount) - powerTileCount(Math.max(0, boxCount));

/** Jami `boxCount` ta quti: savollar tartibda, maxsus qutilar tasodifiy joylarda. */
export function makeBoxes(boxCount: number, random: () => number = Math.random): BoxCell[] {
  const total = Math.max(0, boxCount);
  const powers = powerTileCount(total);
  const slots = shuffle(
    Array.from({ length: total }, (_, index) => index),
    random,
  ).slice(0, powers);
  const special = new Set(slots);
  let question = 0;
  return Array.from({ length: total }, (_, index) =>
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
